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
