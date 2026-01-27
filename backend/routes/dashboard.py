from fastapi import APIRouter, Depends
from middleware.auth_middleware import get_current_user
from database import get_db

router = APIRouter()
db = get_db()

@router.get("/stats")
async def get_dashboard_stats(current_user: dict = Depends(get_current_user)):
    # Count events by status
    events = await db.events.find({}, {"_id": 0}).to_list(1000)
    total_events = len(events)
    planning = len([e for e in events if e["status"] == "planning"])
    executing = len([e for e in events if e["status"] == "executing"])
    closed = len([e for e in events if e["status"] == "closed"])
    
    # Count staff
    staff = await db.staff.find({}, {"_id": 0}).to_list(1000)
    total_staff = len(staff)
    active_staff = len([s for s in staff if s["status"] == "active"])
    
    # Inventory stats
    items = await db.items.find({}, {"_id": 0}).to_list(1000)
    total_items = len(items)
    low_stock_items = len([i for i in items if i["current_stock"] <= i["min_stock"]])
    total_inventory_value = sum(i["current_stock"] * i["unit_cost"] for i in items)
    
    # Recent movements
    movements = await db.movements.find({}, {"_id": 0}).sort("created_at", -1).to_list(10)
    
    return {
        "events": {
            "total": total_events,
            "planning": planning,
            "executing": executing,
            "closed": closed
        },
        "staff": {
            "total": total_staff,
            "active": active_staff
        },
        "inventory": {
            "total_items": total_items,
            "low_stock_count": low_stock_items,
            "total_value": round(total_inventory_value, 2)
        },
        "recent_movements": movements
    }
