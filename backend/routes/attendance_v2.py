"""
Enhanced Shifts and Attendance Routes
"""
from fastapi import APIRouter, HTTPException, Depends
from typing import List, Optional
from models.attendance import (
    ShiftAssignmentCreate, ShiftAssignment,
    AttendanceCheckIn, AttendanceCheckOut, AttendanceRecord,
    KitCreate, Kit, KitItem, InventoryAssignment
)
from middleware.auth_middleware import get_current_user
from database import get_db
from datetime import datetime, timezone, timedelta
import uuid

router = APIRouter()
db = get_db()

# =====================================================
# SHIFT ASSIGNMENT ENDPOINTS
# =====================================================

@router.post("/assignments")
async def create_shift_assignments(
    data: ShiftAssignmentCreate,
    current_user: dict = Depends(get_current_user)
):
    """Assign shifts to multiple employees for a date range"""
    
    # Validate dates
    try:
        start = datetime.strptime(data.start_date, "%Y-%m-%d")
        end = datetime.strptime(data.end_date, "%Y-%m-%d")
        if end < start:
            raise HTTPException(status_code=400, detail="End date must be after start date")
    except ValueError:
        raise HTTPException(status_code=400, detail="Invalid date format. Use YYYY-MM-DD")
    
    # Get staff details
    assignments_created = []
    skipped_inactive = []
    
    for staff_id in data.staff_ids:
        staff = await db.staff.find_one({"id": staff_id}, {"_id": 0})
        if not staff:
            continue
        
        # Check if staff is active - only active staff can be assigned
        if staff.get("status") != "active":
            skipped_inactive.append({
                "staff_id": staff_id,
                "name": staff.get("full_name", ""),
                "status": staff.get("status", "unknown"),
                "reason": "Solo personal activo puede ser asignado a turnos"
            })
            continue
        
        # Check for existing assignment overlap
        existing = await db.shift_assignments.find_one({
            "staff_id": staff_id,
            "event_id": data.event_id,
            "status": "active",
            "$or": [
                {"start_date": {"$lte": data.end_date}, "end_date": {"$gte": data.start_date}}
            ]
        }, {"_id": 0})
        
        if existing:
            # Skip duplicate
            continue
        
        assignment = ShiftAssignment(
            event_id=data.event_id,
            staff_id=staff_id,
            staff_name=staff.get("full_name", ""),
            staff_document=staff.get("document_number", ""),
            start_date=data.start_date,
            end_date=data.end_date,
            start_time=data.start_time,
            end_time=data.end_time,
            zone=data.zone,
            notes=data.notes,
            created_by=current_user["user_id"]
        )
        
        assignment_dict = assignment.model_dump()
        assignment_dict["created_at"] = assignment_dict["created_at"].isoformat()
        
        await db.shift_assignments.insert_one(assignment_dict)
        
        # Return without _id
        del_assignment = {k: v for k, v in assignment_dict.items() if k != "_id"}
        assignments_created.append(del_assignment)
    
    return {
        "message": f"Created {len(assignments_created)} shift assignments",
        "assignments": assignments_created,
        "skipped_inactive": skipped_inactive
    }

@router.get("/assignments")
async def get_shift_assignments(
    event_id: str = None,
    staff_id: str = None,
    date: str = None,
    current_user: dict = Depends(get_current_user)
):
    """Get shift assignments with filters"""
    query = {"status": "active"}
    
    if event_id:
        query["event_id"] = event_id
    if staff_id:
        query["staff_id"] = staff_id
    if date:
        # Find assignments that include this date
        query["start_date"] = {"$lte": date}
        query["end_date"] = {"$gte": date}
    
    assignments = await db.shift_assignments.find(query, {"_id": 0}).sort("start_date", 1).to_list(1000)
    return assignments

@router.get("/assignments/by-date/{date}")
async def get_staff_for_date(
    date: str,
    event_id: str = None,
    current_user: dict = Depends(get_current_user)
):
    """Get all staff assigned for a specific date"""
    query = {
        "status": "active",
        "start_date": {"$lte": date},
        "end_date": {"$gte": date}
    }
    if event_id:
        query["event_id"] = event_id
    
    assignments = await db.shift_assignments.find(query, {"_id": 0}).to_list(1000)
    
    # Group by event if no event_id specified
    if not event_id:
        by_event = {}
        for a in assignments:
            eid = a["event_id"]
            if eid not in by_event:
                by_event[eid] = []
            by_event[eid].append(a)
        return {"date": date, "by_event": by_event, "total": len(assignments)}
    
    return {"date": date, "event_id": event_id, "staff": assignments, "total": len(assignments)}

@router.delete("/assignments/{assignment_id}")
async def cancel_shift_assignment(
    assignment_id: str,
    current_user: dict = Depends(get_current_user)
):
    """Cancel a shift assignment"""
    result = await db.shift_assignments.update_one(
        {"id": assignment_id},
        {"$set": {"status": "cancelled"}}
    )
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Assignment not found")
    return {"message": "Assignment cancelled"}

# =====================================================
# ATTENDANCE CHECK-IN/CHECK-OUT ENDPOINTS
# =====================================================

@router.post("/check-in")
async def attendance_check_in(
    data: AttendanceCheckIn,
    current_user: dict = Depends(get_current_user)
):
    """Check-in an employee with optional item delivery"""
    
    # Get staff info
    staff = await db.staff.find_one({"id": data.staff_id}, {"_id": 0})
    if not staff:
        raise HTTPException(status_code=404, detail="Staff not found")
    
    # Get shift assignment for this date
    assignment = await db.shift_assignments.find_one({
        "staff_id": data.staff_id,
        "event_id": data.event_id,
        "status": "active",
        "start_date": {"$lte": data.date},
        "end_date": {"$gte": data.date}
    }, {"_id": 0})
    
    if not assignment:
        raise HTTPException(status_code=400, detail="No shift assignment found for this date")
    
    # Check for existing attendance
    existing = await db.attendance_records.find_one({
        "staff_id": data.staff_id,
        "event_id": data.event_id,
        "date": data.date
    }, {"_id": 0})
    
    if existing and existing.get("check_in_time"):
        raise HTTPException(status_code=400, detail="Already checked in for this date")
    
    # Calculate check-in time and lateness
    now = datetime.now(timezone.utc)
    check_in_time = now.strftime("%H:%M:%S")
    
    # Parse shift start time
    shift_start = datetime.strptime(assignment["start_time"], "%H:%M")
    current_time = datetime.strptime(now.strftime("%H:%M"), "%H:%M")
    
    is_late = current_time > shift_start
    late_minutes = 0
    if is_late:
        late_minutes = int((current_time - shift_start).total_seconds() / 60)
    
    # Generate attendance ID first
    attendance_id = existing["id"] if existing else str(uuid.uuid4())
    
    # Process items delivery
    items_delivered = []
    for item_data in data.items_delivered:
        item = await db.items.find_one({"id": item_data["item_id"]}, {"_id": 0})
        if item:
            # Check stock
            if item["current_stock"] < item_data["quantity"]:
                raise HTTPException(
                    status_code=400, 
                    detail=f"Insufficient stock for {item['name']}. Available: {item['current_stock']}"
                )
            
            items_delivered.append({
                "item_id": item["id"],
                "item_name": item["name"],
                "quantity": item_data["quantity"],
                "unit_cost": item["unit_cost"]
            })
            
            # Update inventory - move to assigned
            current_assigned = item.get("assigned_stock", 0)
            await db.items.update_one(
                {"id": item["id"]},
                {"$set": {
                    "current_stock": item["current_stock"] - item_data["quantity"],
                    "assigned_stock": current_assigned + item_data["quantity"]
                }}
            )
            
            # Create inventory assignment record
            inv_assignment = {
                "id": str(uuid.uuid4()),
                "item_id": item["id"],
                "item_name": item["name"],
                "staff_id": data.staff_id,
                "staff_name": staff["full_name"],
                "event_id": data.event_id,
                "attendance_id": attendance_id,
                "quantity": item_data["quantity"],
                "unit_cost": item["unit_cost"],
                "total_value": item_data["quantity"] * item["unit_cost"],
                "status": "assigned",
                "assigned_at": now.isoformat()
            }
            await db.inventory_assignments.insert_one(inv_assignment)
    
    # Create or update attendance record
    if existing:
        await db.attendance_records.update_one(
            {"id": existing["id"]},
            {"$set": {
                "check_in_time": check_in_time,
                "status": "present",
                "is_late": is_late,
                "late_minutes": late_minutes,
                "items_delivered": items_delivered,
                "checked_in_by": current_user["user_id"]
            }}
        )
    else:
        record = {
            "id": attendance_id,
            "event_id": data.event_id,
            "staff_id": data.staff_id,
            "staff_name": staff["full_name"],
            "staff_document": staff.get("document_number", ""),
            "date": data.date,
            "shift_start_time": assignment["start_time"],
            "shift_end_time": assignment["end_time"],
            "check_in_time": check_in_time,
            "check_out_time": None,
            "status": "present",
            "is_late": is_late,
            "late_minutes": late_minutes,
            "items_delivered": items_delivered,
            "items_returned": [],
            "notes": "",
            "created_at": now.isoformat(),
            "created_by": current_user["user_id"],
            "checked_in_by": current_user["user_id"],
            "checked_out_by": None
        }
        await db.attendance_records.insert_one(record)
    
    return {
        "message": "Check-in successful",
        "attendance_id": attendance_id,
        "check_in_time": check_in_time,
        "is_late": is_late,
        "late_minutes": late_minutes,
        "items_delivered": len(items_delivered)
    }

@router.post("/check-out/{attendance_id}")
async def attendance_check_out(
    attendance_id: str,
    data: AttendanceCheckOut,
    current_user: dict = Depends(get_current_user)
):
    """Check-out an employee and process item returns"""
    
    # Get attendance record
    record = await db.attendance_records.find_one({"id": attendance_id}, {"_id": 0})
    if not record:
        raise HTTPException(status_code=404, detail="Attendance record not found")
    
    if record.get("check_out_time"):
        raise HTTPException(status_code=400, detail="Already checked out")
    
    now = datetime.now(timezone.utc)
    check_out_time = now.strftime("%H:%M:%S")
    
    # Process item returns
    items_returned = []
    for item_return in data.items_returned:
        item_id = item_return["item_id"]
        quantity = item_return["quantity"]
        status = item_return.get("status", "returned")  # returned, used, damaged, lost
        
        item = await db.items.find_one({"id": item_id}, {"_id": 0})
        if not item:
            continue
        
        items_returned.append({
            "item_id": item_id,
            "item_name": item["name"],
            "quantity": quantity,
            "status": status
        })
        
        # Update inventory based on status
        if status == "returned":
            # Return to stock
            await db.items.update_one(
                {"id": item_id},
                {
                    "$inc": {
                        "current_stock": quantity,
                        "assigned_stock": -quantity
                    }
                }
            )
        else:
            # Item is used/damaged/lost - just remove from assigned
            await db.items.update_one(
                {"id": item_id},
                {"$inc": {"assigned_stock": -quantity}}
            )
            
            # Create movement record for tracking
            movement = {
                "id": str(uuid.uuid4()),
                "item_id": item_id,
                "movement_type": "out",
                "quantity": quantity,
                "reason": f"Item {status} - {record['staff_name']}",
                "event_id": record["event_id"],
                "notes": data.notes,
                "previous_stock": item["current_stock"],
                "new_stock": item["current_stock"],
                "created_at": now.isoformat(),
                "created_by": current_user["user_id"]
            }
            await db.movements.insert_one(movement)
        
        # Update inventory assignment record
        await db.inventory_assignments.update_one(
            {"attendance_id": attendance_id, "item_id": item_id},
            {"$set": {
                "status": status,
                "returned_at": now.isoformat(),
                "notes": data.notes
            }}
        )
    
    # Update attendance record
    await db.attendance_records.update_one(
        {"id": attendance_id},
        {"$set": {
            "check_out_time": check_out_time,
            "items_returned": items_returned,
            "checked_out_by": current_user["user_id"],
            "notes": data.notes
        }}
    )
    
    return {
        "message": "Check-out successful",
        "check_out_time": check_out_time,
        "items_processed": len(items_returned)
    }

@router.post("/mark-absent")
async def mark_absent(
    event_id: str,
    staff_id: str,
    date: str,
    current_user: dict = Depends(get_current_user)
):
    """Mark an employee as absent"""
    
    staff = await db.staff.find_one({"id": staff_id}, {"_id": 0})
    if not staff:
        raise HTTPException(status_code=404, detail="Staff not found")
    
    assignment = await db.shift_assignments.find_one({
        "staff_id": staff_id,
        "event_id": event_id,
        "status": "active",
        "start_date": {"$lte": date},
        "end_date": {"$gte": date}
    }, {"_id": 0})
    
    if not assignment:
        raise HTTPException(status_code=400, detail="No shift assignment found")
    
    # Check existing
    existing = await db.attendance_records.find_one({
        "staff_id": staff_id,
        "event_id": event_id,
        "date": date
    }, {"_id": 0})
    
    if existing:
        await db.attendance_records.update_one(
            {"id": existing["id"]},
            {"$set": {"status": "absent"}}
        )
        return {"message": "Marked as absent", "attendance_id": existing["id"]}
    
    record = AttendanceRecord(
        event_id=event_id,
        staff_id=staff_id,
        staff_name=staff["full_name"],
        staff_document=staff.get("document_number", ""),
        date=date,
        shift_start_time=assignment["start_time"],
        shift_end_time=assignment["end_time"],
        status="absent",
        created_by=current_user["user_id"]
    )
    
    record_dict = record.model_dump()
    record_dict["created_at"] = record_dict["created_at"].isoformat()
    
    await db.attendance_records.insert_one(record_dict)
    
    return {"message": "Marked as absent", "attendance_id": record.id}

@router.get("/records")
async def get_attendance_records(
    event_id: str = None,
    date: str = None,
    status: str = None,
    search: str = None,
    current_user: dict = Depends(get_current_user)
):
    """Get attendance records with filters and search"""
    query = {}
    
    if event_id:
        query["event_id"] = event_id
    if date:
        query["date"] = date
    if status:
        query["status"] = status
    if search:
        query["$or"] = [
            {"staff_name": {"$regex": search, "$options": "i"}},
            {"staff_document": {"$regex": search, "$options": "i"}}
        ]
    
    records = await db.attendance_records.find(query, {"_id": 0}).sort("staff_name", 1).to_list(1000)
    return records

@router.get("/records/{attendance_id}")
async def get_attendance_record(
    attendance_id: str,
    current_user: dict = Depends(get_current_user)
):
    """Get a specific attendance record with full details"""
    record = await db.attendance_records.find_one({"id": attendance_id}, {"_id": 0})
    if not record:
        raise HTTPException(status_code=404, detail="Record not found")
    
    # Get inventory assignments
    assignments = await db.inventory_assignments.find(
        {"attendance_id": attendance_id}, {"_id": 0}
    ).to_list(100)
    
    record["inventory_assignments"] = assignments
    return record

# =====================================================
# KIT ENDPOINTS
# =====================================================

@router.post("/kits")
async def create_kit(
    data: KitCreate,
    current_user: dict = Depends(get_current_user)
):
    """Create a new inventory kit"""
    
    # Validate items exist
    for item in data.items:
        db_item = await db.items.find_one({"id": item.item_id}, {"_id": 0})
        if not db_item:
            raise HTTPException(status_code=400, detail=f"Item {item.item_id} not found")
    
    kit = Kit(
        name=data.name,
        description=data.description,
        items=data.items,
        created_by=current_user["user_id"]
    )
    
    kit_dict = kit.model_dump()
    kit_dict["created_at"] = kit_dict["created_at"].isoformat()
    kit_dict["items"] = [i.model_dump() for i in kit.items]
    
    await db.kits.insert_one(kit_dict)
    
    # Remove MongoDB _id before returning
    kit_dict.pop("_id", None)
    
    return {"message": "Kit created", "kit": kit_dict}

@router.get("/kits")
async def get_kits(current_user: dict = Depends(get_current_user)):
    """Get all active kits"""
    kits = await db.kits.find({"active": True}, {"_id": 0}).to_list(100)
    return kits

@router.get("/kits/{kit_id}")
async def get_kit(kit_id: str, current_user: dict = Depends(get_current_user)):
    """Get a specific kit"""
    kit = await db.kits.find_one({"id": kit_id}, {"_id": 0})
    if not kit:
        raise HTTPException(status_code=404, detail="Kit not found")
    return kit

@router.delete("/kits/{kit_id}")
async def delete_kit(kit_id: str, current_user: dict = Depends(get_current_user)):
    """Deactivate a kit"""
    result = await db.kits.update_one({"id": kit_id}, {"$set": {"active": False}})
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Kit not found")
    return {"message": "Kit deleted"}

# =====================================================
# DASHBOARD / STATS ENDPOINTS
# =====================================================

@router.get("/dashboard/{event_id}/{date}")
async def get_attendance_dashboard(
    event_id: str,
    date: str,
    current_user: dict = Depends(get_current_user)
):
    """Get attendance dashboard for a specific event and date"""
    
    # Get all assignments for this date
    assignments = await db.shift_assignments.find({
        "event_id": event_id,
        "status": "active",
        "start_date": {"$lte": date},
        "end_date": {"$gte": date}
    }, {"_id": 0}).to_list(1000)
    
    # Get attendance records
    records = await db.attendance_records.find({
        "event_id": event_id,
        "date": date
    }, {"_id": 0}).to_list(1000)
    
    records_by_staff = {r["staff_id"]: r for r in records}
    
    # Build summary
    expected = len(assignments)
    present = sum(1 for r in records if r["status"] == "present")
    absent = sum(1 for r in records if r["status"] == "absent")
    pending = expected - present - absent
    late_count = sum(1 for r in records if r.get("is_late", False))
    
    # Calculate inventory in use
    inventory_assigned = await db.inventory_assignments.find({
        "event_id": event_id,
        "status": "assigned"
    }, {"_id": 0}).to_list(1000)
    
    total_items_in_use = sum(a["quantity"] for a in inventory_assigned)
    total_value_in_use = sum(a["total_value"] for a in inventory_assigned)
    
    # Build staff list with status
    staff_list = []
    for assignment in assignments:
        record = records_by_staff.get(assignment["staff_id"])
        staff_list.append({
            "staff_id": assignment["staff_id"],
            "staff_name": assignment["staff_name"],
            "staff_document": assignment["staff_document"],
            "shift_start": assignment["start_time"],
            "shift_end": assignment["end_time"],
            "zone": assignment.get("zone", ""),
            "status": record["status"] if record else "pending",
            "check_in_time": record.get("check_in_time") if record else None,
            "check_out_time": record.get("check_out_time") if record else None,
            "is_late": record.get("is_late", False) if record else False,
            "late_minutes": record.get("late_minutes", 0) if record else 0,
            "attendance_id": record.get("id") if record else None,
            "items_count": len(record.get("items_delivered", [])) if record else 0
        })
    
    return {
        "date": date,
        "event_id": event_id,
        "summary": {
            "expected": expected,
            "present": present,
            "absent": absent,
            "pending": pending,
            "late": late_count,
            "attendance_rate": round((present / expected * 100) if expected > 0 else 0, 1)
        },
        "inventory": {
            "items_in_use": total_items_in_use,
            "value_in_use": total_value_in_use
        },
        "staff": staff_list
    }
