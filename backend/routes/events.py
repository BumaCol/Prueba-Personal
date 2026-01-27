from fastapi import APIRouter, HTTPException, Depends
from typing import List
from models.event import Event, EventCreate, EventUpdate
from middleware.auth_middleware import get_current_user
from database import get_db

router = APIRouter()
db = get_db()

@router.post("/", response_model=Event)
async def create_event(event_data: EventCreate, current_user: dict = Depends(get_current_user)):
    event = Event(**event_data.model_dump(), created_by=current_user["user_id"])
    
    event_dict = event.model_dump()
    event_dict["created_at"] = event_dict["created_at"].isoformat()
    
    await db.events.insert_one(event_dict)
    return event

@router.get("/", response_model=List[Event])
async def get_events(current_user: dict = Depends(get_current_user)):
    events = await db.events.find({}, {"_id": 0}).to_list(1000)
    
    for event in events:
        if isinstance(event.get("created_at"), str):
            from datetime import datetime
            event["created_at"] = datetime.fromisoformat(event["created_at"])
    
    return events

@router.get("/{event_id}", response_model=Event)
async def get_event(event_id: str, current_user: dict = Depends(get_current_user)):
    event = await db.events.find_one({"id": event_id}, {"_id": 0})
    if not event:
        raise HTTPException(status_code=404, detail="Event not found")
    
    if isinstance(event.get("created_at"), str):
        from datetime import datetime
        event["created_at"] = datetime.fromisoformat(event["created_at"])
    
    return event

@router.put("/{event_id}", response_model=Event)
async def update_event(event_id: str, event_data: EventUpdate, current_user: dict = Depends(get_current_user)):
    event = await db.events.find_one({"id": event_id}, {"_id": 0})
    if not event:
        raise HTTPException(status_code=404, detail="Event not found")
    
    update_data = {k: v for k, v in event_data.model_dump().items() if v is not None}
    
    if update_data:
        await db.events.update_one({"id": event_id}, {"$set": update_data})
        event.update(update_data)
    
    if isinstance(event.get("created_at"), str):
        from datetime import datetime
        event["created_at"] = datetime.fromisoformat(event["created_at"])
    
    return event

@router.delete("/{event_id}")
async def delete_event(event_id: str, current_user: dict = Depends(get_current_user)):
    result = await db.events.delete_one({"id": event_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Event not found")
    return {"message": "Event deleted successfully"}
