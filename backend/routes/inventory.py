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
