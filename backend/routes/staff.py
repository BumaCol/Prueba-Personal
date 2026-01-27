from fastapi import APIRouter, HTTPException, Depends
from typing import List
from models.staff import Staff, StaffCreate, StaffUpdate, Shift, ShiftCreate, ShiftAssignment
from middleware.auth_middleware import get_current_user
from database import get_db

router = APIRouter()
db = get_db()

# Staff endpoints
@router.post("/", response_model=Staff)
async def create_staff(staff_data: StaffCreate, current_user: dict = Depends(get_current_user)):
    # Check if email exists
    existing = await db.staff.find_one({"email": staff_data.email}, {"_id": 0})
    if existing:
        raise HTTPException(status_code=400, detail="Email already registered")
    
    staff = Staff(**staff_data.model_dump())
    staff_dict = staff.model_dump()
    staff_dict["created_at"] = staff_dict["created_at"].isoformat()
    
    await db.staff.insert_one(staff_dict)
    return staff

@router.get("/", response_model=List[Staff])
async def get_staff(current_user: dict = Depends(get_current_user)):
    staff_list = await db.staff.find({}, {"_id": 0}).to_list(1000)
    
    for staff in staff_list:
        if isinstance(staff.get("created_at"), str):
            from datetime import datetime
            staff["created_at"] = datetime.fromisoformat(staff["created_at"])
    
    return staff_list

@router.get("/{staff_id}", response_model=Staff)
async def get_staff_by_id(staff_id: str, current_user: dict = Depends(get_current_user)):
    staff = await db.staff.find_one({"id": staff_id}, {"_id": 0})
    if not staff:
        raise HTTPException(status_code=404, detail="Staff not found")
    
    if isinstance(staff.get("created_at"), str):
        from datetime import datetime
        staff["created_at"] = datetime.fromisoformat(staff["created_at"])
    
    return staff

@router.put("/{staff_id}", response_model=Staff)
async def update_staff(staff_id: str, staff_data: StaffUpdate, current_user: dict = Depends(get_current_user)):
    staff = await db.staff.find_one({"id": staff_id}, {"_id": 0})
    if not staff:
        raise HTTPException(status_code=404, detail="Staff not found")
    
    update_data = {k: v for k, v in staff_data.model_dump().items() if v is not None}
    
    if update_data:
        await db.staff.update_one({"id": staff_id}, {"$set": update_data})
        staff.update(update_data)
    
    if isinstance(staff.get("created_at"), str):
        from datetime import datetime
        staff["created_at"] = datetime.fromisoformat(staff["created_at"])
    
    return staff

# Shift endpoints
@router.post("/shifts", response_model=Shift)
async def create_shift(shift_data: ShiftCreate, current_user: dict = Depends(get_current_user)):
    shift = Shift(**shift_data.model_dump())
    shift_dict = shift.model_dump()
    shift_dict["created_at"] = shift_dict["created_at"].isoformat()
    
    await db.shifts.insert_one(shift_dict)
    return shift

@router.get("/shifts", response_model=List[Shift])
async def get_shifts(event_id: str = None, current_user: dict = Depends(get_current_user)):
    query = {"event_id": event_id} if event_id else {}
    shifts = await db.shifts.find(query, {"_id": 0}).to_list(1000)
    
    for shift in shifts:
        if isinstance(shift.get("created_at"), str):
            from datetime import datetime
            shift["created_at"] = datetime.fromisoformat(shift["created_at"])
    
    return shifts

@router.post("/shifts/assign")
async def assign_staff_to_shift(assignment: ShiftAssignment, current_user: dict = Depends(get_current_user)):
    shift = await db.shifts.find_one({"id": assignment.shift_id}, {"_id": 0})
    if not shift:
        raise HTTPException(status_code=404, detail="Shift not found")
    
    staff = await db.staff.find_one({"id": assignment.staff_id}, {"_id": 0})
    if not staff:
        raise HTTPException(status_code=404, detail="Staff not found")
    
    assigned_staff = shift.get("assigned_staff", [])
    if len(assigned_staff) >= shift["capacity"]:
        raise HTTPException(status_code=400, detail="Shift is at full capacity")
    
    if assignment.staff_id in assigned_staff:
        raise HTTPException(status_code=400, detail="Staff already assigned to this shift")
    
    assigned_staff.append(assignment.staff_id)
    await db.shifts.update_one({"id": assignment.shift_id}, {"$set": {"assigned_staff": assigned_staff}})
    
    return {"message": "Staff assigned successfully", "assigned_count": len(assigned_staff), "capacity": shift["capacity"]}
