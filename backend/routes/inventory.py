from fastapi import APIRouter, HTTPException, Depends
from typing import List
from models.inventory import Item, ItemCreate, ItemUpdate, Movement, MovementCreate
from middleware.auth_middleware import get_current_user, require_permission, Roles
from database import get_db

router = APIRouter()
db = get_db()

# Item endpoints
@router.post("/items", response_model=Item)
async def create_item(item_data: ItemCreate, current_user: dict = Depends(require_permission("inventory:create"))):
    # Check if code exists
    existing = await db.items.find_one({"code": item_data.code}, {"_id": 0})
    if existing:
        raise HTTPException(status_code=400, detail="Item code already exists")
    
    item = Item(**item_data.model_dump())
    item_dict = item.model_dump()
    item_dict["created_at"] = item_dict["created_at"].isoformat()
    
    await db.items.insert_one(item_dict)
    return item

@router.get("/items", response_model=List[Item])
async def get_items(current_user: dict = Depends(require_permission("inventory:read"))):
    items = await db.items.find({}, {"_id": 0}).to_list(1000)
    
    for item in items:
        if isinstance(item.get("created_at"), str):
            from datetime import datetime
            item["created_at"] = datetime.fromisoformat(item["created_at"])
    
    return items

@router.get("/items/{item_id}", response_model=Item)
async def get_item(item_id: str, current_user: dict = Depends(get_current_user)):
    item = await db.items.find_one({"id": item_id}, {"_id": 0})
    if not item:
        raise HTTPException(status_code=404, detail="Item not found")
    
    if isinstance(item.get("created_at"), str):
        from datetime import datetime
        item["created_at"] = datetime.fromisoformat(item["created_at"])
    
    return item

@router.put("/items/{item_id}", response_model=Item)
async def update_item(item_id: str, item_data: ItemUpdate, current_user: dict = Depends(get_current_user)):
    item = await db.items.find_one({"id": item_id}, {"_id": 0})
    if not item:
        raise HTTPException(status_code=404, detail="Item not found")
    
    update_data = {k: v for k, v in item_data.model_dump().items() if v is not None}
    
    if update_data:
        await db.items.update_one({"id": item_id}, {"$set": update_data})
        item.update(update_data)
    
    if isinstance(item.get("created_at"), str):
        from datetime import datetime
        item["created_at"] = datetime.fromisoformat(item["created_at"])
    
    return item

@router.delete("/items/{item_id}")
async def delete_item(item_id: str, current_user: dict = Depends(require_permission("inventory:delete"))):
    """Delete an inventory item - Only super_admin can delete"""
    # Check if user is super_admin
    if current_user.get("role") != "super_admin":
        raise HTTPException(status_code=403, detail="Solo el super administrador puede eliminar ítems")
    
    # Check if item exists
    item = await db.items.find_one({"id": item_id}, {"_id": 0})
    if not item:
        raise HTTPException(status_code=404, detail="Ítem no encontrado")
    
    # Delete the item
    await db.items.delete_one({"id": item_id})
    
    # Also delete related movements
    await db.movements.delete_many({"item_id": item_id})
    
    return {"message": f"Ítem '{item.get('name')}' eliminado exitosamente"}

@router.get("/items/alerts/low-stock")
async def get_low_stock_items(current_user: dict = Depends(get_current_user)):
    items = await db.items.find({}, {"_id": 0}).to_list(1000)
    low_stock = [item for item in items if item["current_stock"] <= item["min_stock"]]
    return {"count": len(low_stock), "items": low_stock}

# Movement endpoints
@router.post("/movements", response_model=Movement)
async def create_movement(movement_data: MovementCreate, current_user: dict = Depends(get_current_user)):
    # Get item
    item = await db.items.find_one({"id": movement_data.item_id}, {"_id": 0})
    if not item:
        raise HTTPException(status_code=404, detail="Item not found")
    
    previous_stock = item["current_stock"]
    
    # Calculate new stock based on movement type
    if movement_data.movement_type == "in":
        new_stock = previous_stock + movement_data.quantity
    elif movement_data.movement_type == "out":
        new_stock = previous_stock - movement_data.quantity
        if new_stock < 0:
            raise HTTPException(status_code=400, detail="Insufficient stock")
    elif movement_data.movement_type == "adjust":
        new_stock = movement_data.quantity
    else:  # transfer
        new_stock = previous_stock - movement_data.quantity
        if new_stock < 0:
            raise HTTPException(status_code=400, detail="Insufficient stock for transfer")
    
    # Create movement record
    movement = Movement(
        **movement_data.model_dump(),
        created_by=current_user["user_id"],
        previous_stock=previous_stock,
        new_stock=new_stock
    )
    
    movement_dict = movement.model_dump()
    movement_dict["created_at"] = movement_dict["created_at"].isoformat()
    
    # Update item stock
    await db.items.update_one({"id": movement_data.item_id}, {"$set": {"current_stock": new_stock}})
    
    # Save movement
    await db.movements.insert_one(movement_dict)
    
    return movement

@router.get("/movements", response_model=List[Movement])
async def get_movements(item_id: str = None, event_id: str = None, current_user: dict = Depends(get_current_user)):
    query = {}
    if item_id:
        query["item_id"] = item_id
    if event_id:
        query["event_id"] = event_id
    
    movements = await db.movements.find(query, {"_id": 0}).sort("created_at", -1).to_list(1000)
    
    for movement in movements:
        if isinstance(movement.get("created_at"), str):
            from datetime import datetime
            movement["created_at"] = datetime.fromisoformat(movement["created_at"])
    
    return movements

@router.get("/movements/export")
async def export_movements(
    item_id: str = None, 
    event_id: str = None, 
    current_user: dict = Depends(require_permission("inventory:read"))
):
    """Export movements to Excel"""
    import openpyxl
    from openpyxl.styles import Font, PatternFill, Alignment
    from openpyxl.utils import get_column_letter
    from io import BytesIO
    from datetime import datetime
    
    query = {}
    if item_id:
        query["item_id"] = item_id
    if event_id:
        query["event_id"] = event_id
    
    movements = await db.movements.find(query, {"_id": 0}).sort("created_at", -1).to_list(5000)
    
    # Get item names
    item_ids = list({m["item_id"] for m in movements if m.get("item_id")})
    items_map = {}
    if item_ids:
        items = await db.items.find({"id": {"$in": item_ids}}, {"_id": 0, "id": 1, "name": 1, "code": 1}).to_list(1000)
        items_map = {i["id"]: i for i in items}
    
    # Create Excel
    wb = openpyxl.Workbook()
    ws = wb.active
    ws.title = "Movimientos Inventario"
    
    headers = ["Fecha", "Ítem", "Código", "Tipo", "Cantidad", "Stock Anterior", "Stock Nuevo", "Motivo", "Notas"]
    header_fill = PatternFill(start_color="1A4D2E", end_color="1A4D2E", fill_type="solid")
    header_font = Font(bold=True, color="FFFFFF")
    
    for col_idx, header in enumerate(headers, 1):
        cell = ws.cell(row=1, column=col_idx, value=header)
        cell.fill = header_fill
        cell.font = header_font
        cell.alignment = Alignment(horizontal="center")
        ws.column_dimensions[get_column_letter(col_idx)].width = 16
    
    type_labels = {"in": "Entrada", "out": "Salida", "adjust": "Ajuste", "transfer": "Transferencia"}
    
    for row_idx, mov in enumerate(movements, 2):
        item_info = items_map.get(mov.get("item_id"), {})
        mov_date = mov.get("created_at", "")
        if isinstance(mov_date, str):
            mov_date = mov_date[:19]
        
        ws.cell(row=row_idx, column=1, value=mov_date)
        ws.cell(row=row_idx, column=2, value=item_info.get("name", mov.get("item_name", "")))
        ws.cell(row=row_idx, column=3, value=item_info.get("code", mov.get("item_code", "")))
        ws.cell(row=row_idx, column=4, value=type_labels.get(mov.get("movement_type"), mov.get("movement_type", "")))
        ws.cell(row=row_idx, column=5, value=mov.get("quantity", 0))
        ws.cell(row=row_idx, column=6, value=mov.get("previous_stock", 0))
        ws.cell(row=row_idx, column=7, value=mov.get("new_stock", 0))
        ws.cell(row=row_idx, column=8, value=mov.get("reason", ""))
        ws.cell(row=row_idx, column=9, value=mov.get("notes", ""))
    
    output = BytesIO()
    wb.save(output)
    output.seek(0)
    
    filename = f"movimientos_inventario_{datetime.now().strftime('%Y%m%d_%H%M%S')}.xlsx"
    
    return StreamingResponse(
        output,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": f"attachment; filename={filename}"}
    )


# =====================================================
# INVENTORY ASSIGNMENTS HISTORY (for attendance)
# =====================================================
@router.get("/assignments/history")
async def get_inventory_assignments_history(
    event_id: str = None,
    staff_name: str = None,
    staff_document: str = None,
    item_id: str = None,
    item_name: str = None,
    status: str = None,
    date_from: str = None,
    date_to: str = None,
    current_user: dict = Depends(require_permission("inventory:read"))
):
    """Get inventory assignments history with filters"""
    
    # Build query
    query = {}
    if event_id:
        query["event_id"] = event_id
    if status:
        query["status"] = status
    if item_id:
        query["item_id"] = item_id
    
    # Get all assignments
    assignments = await db.inventory_assignments.find(query, {"_id": 0}).sort("assigned_at", -1).to_list(5000)
    
    # Filter by item name if provided
    if item_name:
        assignments = [a for a in assignments if item_name.lower() in a.get("item_name", "").lower()]
    
    # Filter by staff name or document (need to join with attendance_records)
    if staff_name or staff_document:
        # Get attendance records matching the search
        att_query = {}
        if staff_name:
            att_query["staff_name"] = {"$regex": staff_name, "$options": "i"}
        if staff_document:
            att_query["staff_document"] = {"$regex": staff_document, "$options": "i"}
        
        matching_attendance = await db.attendance_records.find(att_query, {"_id": 0, "id": 1}).to_list(5000)
        matching_ids = {a["id"] for a in matching_attendance}
        
        assignments = [a for a in assignments if a.get("attendance_id") in matching_ids]
    
    # Filter by date
    if date_from or date_to:
        filtered = []
        for a in assignments:
            assigned_date = a.get("assigned_at", "")[:10]  # Get YYYY-MM-DD
            if date_from and assigned_date < date_from:
                continue
            if date_to and assigned_date > date_to:
                continue
            filtered.append(a)
        assignments = filtered
    
    # Enrich with attendance record info (staff document, event name)
    attendance_ids = list({a["attendance_id"] for a in assignments if a.get("attendance_id")})
    attendance_map = {}
    if attendance_ids:
        att_records = await db.attendance_records.find(
            {"id": {"$in": attendance_ids}}, 
            {"_id": 0, "id": 1, "staff_document": 1, "date": 1, "event_id": 1}
        ).to_list(5000)
        attendance_map = {a["id"]: a for a in att_records}
    
    # Get event names
    event_ids = list({a["event_id"] for a in assignments if a.get("event_id")})
    event_map = {}
    if event_ids:
        events = await db.events.find({"id": {"$in": event_ids}}, {"_id": 0, "id": 1, "name": 1}).to_list(100)
        event_map = {e["id"]: e["name"] for e in events}
    
    # Enrich assignments
    for a in assignments:
        att = attendance_map.get(a.get("attendance_id"), {})
        a["staff_document"] = att.get("staff_document", "")
        a["date"] = att.get("date", a.get("assigned_at", "")[:10])
        a["event_name"] = event_map.get(a.get("event_id"), "")
    
    return assignments


@router.get("/assignments/summary")
async def get_inventory_assignments_summary(
    event_id: str = None,
    date_from: str = None,
    date_to: str = None,
    current_user: dict = Depends(require_permission("inventory:read"))
):
    """Get summary statistics of inventory assignments by status"""
    
    query = {}
    if event_id:
        query["event_id"] = event_id
    
    assignments = await db.inventory_assignments.find(query, {"_id": 0}).to_list(10000)
    
    # Filter by date if provided
    if date_from or date_to:
        filtered = []
        for a in assignments:
            assigned_date = a.get("assigned_at", "")[:10]
            if date_from and assigned_date < date_from:
                continue
            if date_to and assigned_date > date_to:
                continue
            filtered.append(a)
        assignments = filtered
    
    # Calculate summary by status
    summary = {
        "total": {"count": 0, "quantity": 0, "value": 0},
        "in_use": {"count": 0, "quantity": 0, "value": 0},
        "returned": {"count": 0, "quantity": 0, "value": 0},
        "used": {"count": 0, "quantity": 0, "value": 0},
        "damaged": {"count": 0, "quantity": 0, "value": 0},
        "lost": {"count": 0, "quantity": 0, "value": 0}
    }
    
    # Summary by item
    by_item = {}
    
    for a in assignments:
        status = a.get("status", "in_use")
        quantity = a.get("quantity", 0)
        value = a.get("total_value", 0)
        item_name = a.get("item_name", "Unknown")
        
        # Total
        summary["total"]["count"] += 1
        summary["total"]["quantity"] += quantity
        summary["total"]["value"] += value
        
        # By status
        if status in summary:
            summary[status]["count"] += 1
            summary[status]["quantity"] += quantity
            summary[status]["value"] += value
        
        # By item
        if item_name not in by_item:
            by_item[item_name] = {
                "item_id": a.get("item_id"),
                "item_name": item_name,
                "total_assigned": 0,
                "returned": 0,
                "used": 0,
                "damaged": 0,
                "lost": 0,
                "in_use": 0,
                "total_value": 0
            }
        
        by_item[item_name]["total_assigned"] += quantity
        by_item[item_name]["total_value"] += value
        if status in by_item[item_name]:
            by_item[item_name][status] += quantity
    
    return {
        "summary": summary,
        "by_item": list(by_item.values())
    }


@router.get("/assignments/export")
async def export_inventory_assignments(
    event_id: str = None,
    staff_name: str = None,
    staff_document: str = None,
    item_id: str = None,
    item_name: str = None,
    status: str = None,
    date_from: str = None,
    date_to: str = None,
    current_user: dict = Depends(require_permission("inventory:read"))
):
    """Export inventory assignments to Excel"""
    import openpyxl
    from openpyxl.styles import Font, PatternFill, Alignment
    from openpyxl.utils import get_column_letter
    from io import BytesIO
    from datetime import datetime
    
    # Get filtered assignments (reuse logic from history endpoint)
    query = {}
    if event_id:
        query["event_id"] = event_id
    if status:
        query["status"] = status
    if item_id:
        query["item_id"] = item_id
    
    assignments = await db.inventory_assignments.find(query, {"_id": 0}).sort("assigned_at", -1).to_list(10000)
    
    # Filter by item name
    if item_name:
        assignments = [a for a in assignments if item_name.lower() in a.get("item_name", "").lower()]
    
    # Filter by staff
    if staff_name or staff_document:
        att_query = {}
        if staff_name:
            att_query["staff_name"] = {"$regex": staff_name, "$options": "i"}
        if staff_document:
            att_query["staff_document"] = {"$regex": staff_document, "$options": "i"}
        
        matching_attendance = await db.attendance_records.find(att_query, {"_id": 0, "id": 1}).to_list(5000)
        matching_ids = {a["id"] for a in matching_attendance}
        assignments = [a for a in assignments if a.get("attendance_id") in matching_ids]
    
    # Filter by date
    if date_from or date_to:
        filtered = []
        for a in assignments:
            assigned_date = a.get("assigned_at", "")[:10]
            if date_from and assigned_date < date_from:
                continue
            if date_to and assigned_date > date_to:
                continue
            filtered.append(a)
        assignments = filtered
    
    # Enrich with attendance and event info
    attendance_ids = list({a["attendance_id"] for a in assignments if a.get("attendance_id")})
    attendance_map = {}
    if attendance_ids:
        att_records = await db.attendance_records.find(
            {"id": {"$in": attendance_ids}}, 
            {"_id": 0, "id": 1, "staff_document": 1, "date": 1}
        ).to_list(5000)
        attendance_map = {a["id"]: a for a in att_records}
    
    event_ids = list({a["event_id"] for a in assignments if a.get("event_id")})
    event_map = {}
    if event_ids:
        events = await db.events.find({"id": {"$in": event_ids}}, {"_id": 0, "id": 1, "name": 1}).to_list(100)
        event_map = {e["id"]: e["name"] for e in events}
    
    # Create Excel
    wb = openpyxl.Workbook()
    ws = wb.active
    ws.title = "Historial Asignaciones"
    
    # Headers
    headers = ["Fecha", "Evento", "Empleado", "Documento", "Item", "Cantidad", "Costo Unit.", "Valor Total", "Estado"]
    header_fill = PatternFill(start_color="1A4D2E", end_color="1A4D2E", fill_type="solid")
    header_font = Font(bold=True, color="FFFFFF")
    
    for col_idx, header in enumerate(headers, 1):
        cell = ws.cell(row=1, column=col_idx, value=header)
        cell.fill = header_fill
        cell.font = header_font
        cell.alignment = Alignment(horizontal="center")
        ws.column_dimensions[get_column_letter(col_idx)].width = 18
    
    # Status labels
    status_labels = {
        "in_use": "En Uso",
        "returned": "Devuelto",
        "used": "Gastado",
        "damaged": "Dañado",
        "lost": "Perdido"
    }
    
    # Data rows
    for row_idx, a in enumerate(assignments, 2):
        att = attendance_map.get(a.get("attendance_id"), {})
        date = att.get("date", a.get("assigned_at", "")[:10])
        
        ws.cell(row=row_idx, column=1, value=date)
        ws.cell(row=row_idx, column=2, value=event_map.get(a.get("event_id"), ""))
        ws.cell(row=row_idx, column=3, value=a.get("staff_name", ""))
        ws.cell(row=row_idx, column=4, value=att.get("staff_document", ""))
        ws.cell(row=row_idx, column=5, value=a.get("item_name", ""))
        ws.cell(row=row_idx, column=6, value=a.get("quantity", 0))
        ws.cell(row=row_idx, column=7, value=a.get("unit_cost", 0))
        ws.cell(row=row_idx, column=8, value=a.get("total_value", 0))
        ws.cell(row=row_idx, column=9, value=status_labels.get(a.get("status"), a.get("status", "")))
    
    # Save to bytes
    output = BytesIO()
    wb.save(output)
    output.seek(0)
    
    filename = f"historial_asignaciones_{datetime.now().strftime('%Y%m%d_%H%M%S')}.xlsx"
    
    return StreamingResponse(
        output,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": f"attachment; filename={filename}"}
    )


# Dashboard and Analytics endpoints
@router.get("/dashboard")
async def get_inventory_dashboard(current_user: dict = Depends(require_permission("inventory:read"))):
    """Get comprehensive inventory dashboard data"""
    items = await db.items.find({}, {"_id": 0}).to_list(1000)
    movements = await db.movements.find({}, {"_id": 0}).sort("created_at", -1).to_list(100)
    
    # Calculate metrics
    total_items = len(items)
    total_value = sum(item["current_stock"] * item["unit_cost"] for item in items)
    low_stock_items = [item for item in items if item["current_stock"] <= item["min_stock"]]
    out_of_stock = [item for item in items if item["current_stock"] == 0]
    
    # Category breakdown
    by_category = {}
    for item in items:
        cat = item["category"]
        if cat not in by_category:
            by_category[cat] = {"count": 0, "value": 0, "items": []}
        by_category[cat]["count"] += 1
        by_category[cat]["value"] += item["current_stock"] * item["unit_cost"]
        by_category[cat]["items"].append({
            "id": item["id"],
            "name": item["name"],
            "stock": item["current_stock"]
        })
    
    # Recent movements summary
    recent_in = sum(1 for m in movements[:50] if m["movement_type"] == "in")
    recent_out = sum(1 for m in movements[:50] if m["movement_type"] == "out")
    
    # Top moving items (most movements)
    item_movement_count = {}
    for m in movements:
        item_id = m["item_id"]
        item_movement_count[item_id] = item_movement_count.get(item_id, 0) + 1
    
    top_moving = sorted(item_movement_count.items(), key=lambda x: x[1], reverse=True)[:5]
    top_moving_items = []
    for item_id, count in top_moving:
        item = next((i for i in items if i["id"] == item_id), None)
        if item:
            top_moving_items.append({
                "id": item_id,
                "name": item["name"],
                "movement_count": count
            })
    
    return {
        "summary": {
            "total_items": total_items,
            "total_value": total_value,
            "low_stock_count": len(low_stock_items),
            "out_of_stock_count": len(out_of_stock)
        },
        "by_category": by_category,
        "alerts": {
            "low_stock": [{
                "id": item["id"],
                "name": item["name"],
                "code": item["code"],
                "current_stock": item["current_stock"],
                "min_stock": item["min_stock"],
                "unit": item["unit"]
            } for item in low_stock_items],
            "out_of_stock": [{
                "id": item["id"],
                "name": item["name"],
                "code": item["code"]
            } for item in out_of_stock]
        },
        "recent_activity": {
            "entries": recent_in,
            "exits": recent_out,
            "last_movements": movements[:10]
        },
        "top_moving_items": top_moving_items
    }

@router.get("/kardex/{item_id}")
async def get_item_kardex(item_id: str, current_user: dict = Depends(require_permission("inventory:read"))):
    """Get Kardex (movement history) for a specific item"""
    item = await db.items.find_one({"id": item_id}, {"_id": 0})
    if not item:
        raise HTTPException(status_code=404, detail="Item not found")
    
    # Get all movements for this item
    movements = await db.movements.find({"item_id": item_id}, {"_id": 0}).sort("created_at", 1).to_list(1000)
    
    # Process movements into Kardex format
    kardex_entries = []
    running_balance = 0
    
    for movement in movements:
        if isinstance(movement.get("created_at"), str):
            movement["created_at"] = movement["created_at"]
        
        entry = {
            "id": movement["id"],
            "date": movement["created_at"] if isinstance(movement["created_at"], str) else movement["created_at"].isoformat(),
            "type": movement["movement_type"],
            "reason": movement["reason"],
            "notes": movement.get("notes", ""),
            "quantity_in": movement["quantity"] if movement["movement_type"] == "in" else 0,
            "quantity_out": movement["quantity"] if movement["movement_type"] in ["out", "transfer"] else 0,
            "previous_balance": movement["previous_stock"],
            "new_balance": movement["new_stock"],
            "unit_cost": item["unit_cost"],
            "total_value": movement["new_stock"] * item["unit_cost"]
        }
        kardex_entries.append(entry)
        running_balance = movement["new_stock"]
    
    return {
        "item": {
            "id": item["id"],
            "code": item["code"],
            "name": item["name"],
            "category": item["category"],
            "unit": item["unit"],
            "unit_cost": item["unit_cost"],
            "current_stock": item["current_stock"],
            "min_stock": item["min_stock"],
            "location": item["location"]
        },
        "kardex": kardex_entries,
        "totals": {
            "total_entries": sum(e["quantity_in"] for e in kardex_entries),
            "total_exits": sum(e["quantity_out"] for e in kardex_entries),
            "current_balance": running_balance,
            "current_value": running_balance * item["unit_cost"]
        }
    }

@router.get("/valuation")
async def get_inventory_valuation(current_user: dict = Depends(require_permission("inventory:read"))):
    """Get inventory valuation report"""
    items = await db.items.find({}, {"_id": 0}).to_list(1000)
    
    valuation = []
    total_value = 0
    
    for item in items:
        item_value = item["current_stock"] * item["unit_cost"]
        total_value += item_value
        valuation.append({
            "id": item["id"],
            "code": item["code"],
            "name": item["name"],
            "category": item["category"],
            "unit": item["unit"],
            "unit_cost": item["unit_cost"],
            "current_stock": item["current_stock"],
            "total_value": item_value,
            "location": item["location"]
        })
    
    # Sort by value descending
    valuation.sort(key=lambda x: x["total_value"], reverse=True)
    
    # Group by category
    by_category = {}
    for item in valuation:
        cat = item["category"]
        if cat not in by_category:
            by_category[cat] = {"items": [], "total_value": 0, "item_count": 0}
        by_category[cat]["items"].append(item)
        by_category[cat]["total_value"] += item["total_value"]
        by_category[cat]["item_count"] += 1
    
    return {
        "items": valuation,
        "by_category": by_category,
        "total_value": total_value,
        "item_count": len(items)
    }

# =====================================================
# IMPORT / EXPORT ENDPOINTS
# =====================================================
from fastapi.responses import StreamingResponse
from io import BytesIO
import openpyxl
from openpyxl.styles import Font, PatternFill, Alignment, Border, Side
from openpyxl.utils import get_column_letter

# Excel template columns
INVENTORY_EXCEL_COLUMNS = [
    ("code", "Código", "Texto", "INV-001"),
    ("name", "Nombre", "Texto", "Bolsa Biodegradable"),
    ("category", "Categoría", "Texto (insumos/equipos/uniformes/herramientas/otros)", "insumos"),
    ("current_stock", "Stock Actual", "Número entero", "100"),
    ("min_stock", "Stock Mínimo", "Número entero", "10"),
    ("cost_per_unit", "Costo Unitario", "Número decimal", "2.50"),
    ("supplier", "Proveedor", "Texto (opcional)", "Proveedor ABC"),
    ("location", "Ubicación", "Texto (opcional)", "Bodega A"),
    ("description", "Descripción", "Texto (opcional)", "Bolsas ecológicas")
]

@router.get("/template/download")
async def download_inventory_template(current_user: dict = Depends(require_permission("inventory:read"))):
    """Download Excel template for inventory import"""
    wb = openpyxl.Workbook()
    
    # Instructions sheet
    ws_instructions = wb.active
    ws_instructions.title = "Instrucciones"
    
    instructions = [
        "PLANTILLA DE IMPORTACIÓN DE INVENTARIO - LUUP",
        "",
        "Instrucciones:",
        "1. Use la hoja 'Datos' para ingresar los items de inventario",
        "2. No modifique los encabezados de las columnas",
        "3. Campos obligatorios: Código, Nombre, Categoría, Stock Actual",
        "4. Categorías válidas: insumos, equipos, uniformes, herramientas, otros",
        "5. El código debe ser único para cada item",
        "6. Los items con código existente serán actualizados",
        "",
        "Columnas disponibles:",
    ]
    
    for row_idx, text in enumerate(instructions, 1):
        ws_instructions.cell(row=row_idx, column=1, value=text)
        if row_idx == 1:
            ws_instructions.cell(row=row_idx, column=1).font = Font(bold=True, size=14)
    
    start_row = len(instructions) + 1
    headers = ["Campo", "Descripción", "Tipo", "Ejemplo"]
    for col_idx, header in enumerate(headers, 1):
        cell = ws_instructions.cell(row=start_row, column=col_idx, value=header)
        cell.font = Font(bold=True)
        cell.fill = PatternFill(start_color="1A4D2E", end_color="1A4D2E", fill_type="solid")
        cell.font = Font(bold=True, color="FFFFFF")
    
    for row_idx, (field, header, format_hint, example) in enumerate(INVENTORY_EXCEL_COLUMNS, start_row + 1):
        ws_instructions.cell(row=row_idx, column=1, value=header)
        ws_instructions.cell(row=row_idx, column=2, value=field)
        ws_instructions.cell(row=row_idx, column=3, value=format_hint)
        ws_instructions.cell(row=row_idx, column=4, value=example)
    
    # Adjust column widths
    ws_instructions.column_dimensions['A'].width = 25
    ws_instructions.column_dimensions['B'].width = 20
    ws_instructions.column_dimensions['C'].width = 40
    ws_instructions.column_dimensions['D'].width = 25
    
    # Data sheet
    ws_data = wb.create_sheet("Datos")
    
    # Headers
    header_fill = PatternFill(start_color="1A4D2E", end_color="1A4D2E", fill_type="solid")
    header_font = Font(bold=True, color="FFFFFF")
    
    for col_idx, (field, header, _, _) in enumerate(INVENTORY_EXCEL_COLUMNS, 1):
        cell = ws_data.cell(row=1, column=col_idx, value=header)
        cell.fill = header_fill
        cell.font = header_font
        cell.alignment = Alignment(horizontal="center")
        ws_data.column_dimensions[get_column_letter(col_idx)].width = 18
    
    # Add example row
    example_data = ["INV-001", "Bolsa Biodegradable", "insumos", 100, 10, 2.50, "Proveedor ABC", "Bodega A", "Bolsas ecológicas"]
    for col_idx, value in enumerate(example_data, 1):
        ws_data.cell(row=2, column=col_idx, value=value)
    
    # Save to bytes
    output = BytesIO()
    wb.save(output)
    output.seek(0)
    
    return StreamingResponse(
        output,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": "attachment; filename=plantilla_inventario_luup.xlsx"}
    )

@router.get("/export")
async def export_inventory(current_user: dict = Depends(require_permission("inventory:read"))):
    """Export current inventory to Excel"""
    items = await db.items.find({}, {"_id": 0}).to_list(1000)
    
    wb = openpyxl.Workbook()
    ws = wb.active
    ws.title = "Inventario"
    
    # Headers
    headers = ["Código", "Nombre", "Categoría", "Stock Actual", "Stock Asignado", "Stock Mínimo", 
               "Costo Unitario", "Valor Total", "Proveedor", "Ubicación", "Descripción"]
    
    header_fill = PatternFill(start_color="1A4D2E", end_color="1A4D2E", fill_type="solid")
    header_font = Font(bold=True, color="FFFFFF")
    
    for col_idx, header in enumerate(headers, 1):
        cell = ws.cell(row=1, column=col_idx, value=header)
        cell.fill = header_fill
        cell.font = header_font
        cell.alignment = Alignment(horizontal="center")
        ws.column_dimensions[get_column_letter(col_idx)].width = 18
    
    # Data rows
    for row_idx, item in enumerate(items, 2):
        ws.cell(row=row_idx, column=1, value=item.get("code", ""))
        ws.cell(row=row_idx, column=2, value=item.get("name", ""))
        ws.cell(row=row_idx, column=3, value=item.get("category", ""))
        ws.cell(row=row_idx, column=4, value=item.get("current_stock", 0))
        ws.cell(row=row_idx, column=5, value=item.get("assigned_stock", 0))
        ws.cell(row=row_idx, column=6, value=item.get("min_stock", 0))
        ws.cell(row=row_idx, column=7, value=item.get("cost_per_unit", 0))
        ws.cell(row=row_idx, column=8, value=item.get("current_stock", 0) * item.get("cost_per_unit", 0))
        ws.cell(row=row_idx, column=9, value=item.get("supplier", ""))
        ws.cell(row=row_idx, column=10, value=item.get("location", ""))
        ws.cell(row=row_idx, column=11, value=item.get("description", ""))
    
    # Save to bytes
    output = BytesIO()
    wb.save(output)
    output.seek(0)
    
    from datetime import datetime
    filename = f"inventario_luup_{datetime.now().strftime('%Y%m%d_%H%M%S')}.xlsx"
    
    return StreamingResponse(
        output,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": f"attachment; filename={filename}"}
    )

from fastapi import UploadFile, File

@router.post("/import")
async def import_inventory(
    file: UploadFile = File(...),
    current_user: dict = Depends(require_permission("inventory:create"))
):
    """Import inventory items from Excel file"""
    if not file.filename.endswith(('.xlsx', '.xls')):
        raise HTTPException(status_code=400, detail="Solo se permiten archivos Excel (.xlsx, .xls)")
    
    try:
        contents = await file.read()
        wb = openpyxl.load_workbook(BytesIO(contents))
        
        # Try to find data sheet
        ws = wb["Datos"] if "Datos" in wb.sheetnames else wb.active
        
        # Get headers from first row
        headers = [cell.value for cell in ws[1]]
        
        # Map Spanish headers to field names
        header_map = {
            "Código": "code",
            "Nombre": "name", 
            "Categoría": "category",
            "Stock Actual": "current_stock",
            "Stock Mínimo": "min_stock",
            "Costo Unitario": "cost_per_unit",
            "Proveedor": "supplier",
            "Ubicación": "location",
            "Descripción": "description"
        }
        
        # Process rows
        imported = 0
        updated = 0
        errors = []
        
        for row_idx, row in enumerate(ws.iter_rows(min_row=2, values_only=True), 2):
            if not any(row):  # Skip empty rows
                continue
            
            row_data = {}
            for col_idx, value in enumerate(row):
                if col_idx < len(headers) and headers[col_idx] in header_map:
                    field = header_map[headers[col_idx]]
                    row_data[field] = value
            
            # Validate required fields
            if not row_data.get("code") or not row_data.get("name"):
                errors.append(f"Fila {row_idx}: Código y Nombre son obligatorios")
                continue
            
            # Set defaults
            row_data["current_stock"] = int(row_data.get("current_stock") or 0)
            row_data["min_stock"] = int(row_data.get("min_stock") or 0)
            row_data["cost_per_unit"] = float(row_data.get("cost_per_unit") or 0)
            row_data["category"] = row_data.get("category") or "otros"
            row_data["assigned_stock"] = 0
            
            # Validate category
            valid_categories = ["insumos", "equipos", "uniformes", "herramientas", "otros"]
            if row_data["category"] not in valid_categories:
                row_data["category"] = "otros"
            
            # Check if exists
            existing = await db.items.find_one({"code": row_data["code"]}, {"_id": 0})
            
            if existing:
                # Update existing
                await db.items.update_one(
                    {"code": row_data["code"]},
                    {"$set": {
                        "name": row_data["name"],
                        "category": row_data["category"],
                        "current_stock": row_data["current_stock"],
                        "min_stock": row_data["min_stock"],
                        "cost_per_unit": row_data["cost_per_unit"],
                        "supplier": row_data.get("supplier"),
                        "location": row_data.get("location"),
                        "description": row_data.get("description")
                    }}
                )
                updated += 1
            else:
                # Create new
                import uuid
                from datetime import datetime
                row_data["id"] = str(uuid.uuid4())
                row_data["created_at"] = datetime.utcnow().isoformat()
                await db.items.insert_one(row_data)
                imported += 1
        
        return {
            "message": f"Importación completada",
            "imported": imported,
            "updated": updated,
            "errors": errors
        }
        
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Error al procesar archivo: {str(e)}")
