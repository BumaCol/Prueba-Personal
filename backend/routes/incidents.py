from fastapi import APIRouter, HTTPException, Depends, UploadFile, File
from typing import List, Optional
from models.incident import Incident, IncidentCreate, IncidentUpdate
from middleware.auth_middleware import get_current_user
from database import get_db
from datetime import datetime, timezone

router = APIRouter()
db = get_db()

@router.post("/", response_model=Incident)
async def create_incident(incident_data: IncidentCreate, current_user: dict = Depends(get_current_user)):
    incident = Incident(**incident_data.model_dump(), created_by=current_user["user_id"])
    
    incident_dict = incident.model_dump()
    incident_dict["created_at"] = incident_dict["created_at"].isoformat()
    if incident_dict.get("resolved_at"):
        incident_dict["resolved_at"] = incident_dict["resolved_at"].isoformat()
    
    await db.incidents.insert_one(incident_dict)
    return incident

@router.get("/", response_model=List[Incident])
async def get_incidents(
    event_id: str = None,
    status: str = None,
    severity: str = None,
    category: str = None,
    current_user: dict = Depends(get_current_user)
):
    query = {}
    if event_id:
        query["event_id"] = event_id
    if status:
        query["status"] = status
    if severity:
        query["severity"] = severity
    if category:
        query["category"] = category
    
    incidents = await db.incidents.find(query, {"_id": 0}).sort("created_at", -1).to_list(1000)
    
    for incident in incidents:
        if isinstance(incident.get("created_at"), str):
            incident["created_at"] = datetime.fromisoformat(incident["created_at"])
        if incident.get("resolved_at") and isinstance(incident.get("resolved_at"), str):
            incident["resolved_at"] = datetime.fromisoformat(incident["resolved_at"])
    
    return incidents

@router.get("/{incident_id}", response_model=Incident)
async def get_incident(incident_id: str, current_user: dict = Depends(get_current_user)):
    incident = await db.incidents.find_one({"id": incident_id}, {"_id": 0})
    if not incident:
        raise HTTPException(status_code=404, detail="Incident not found")
    
    if isinstance(incident.get("created_at"), str):
        incident["created_at"] = datetime.fromisoformat(incident["created_at"])
    if incident.get("resolved_at") and isinstance(incident.get("resolved_at"), str):
        incident["resolved_at"] = datetime.fromisoformat(incident["resolved_at"])
    
    return incident

@router.put("/{incident_id}", response_model=Incident)
async def update_incident(
    incident_id: str,
    incident_data: IncidentUpdate,
    current_user: dict = Depends(get_current_user)
):
    incident = await db.incidents.find_one({"id": incident_id}, {"_id": 0})
    if not incident:
        raise HTTPException(status_code=404, detail="Incident not found")
    
    update_data = {k: v for k, v in incident_data.model_dump().items() if v is not None}
    
    # If status changed to resolved, record resolution time
    if update_data.get("status") == "resolved" and incident.get("status") != "resolved":
        update_data["resolved_at"] = datetime.now(timezone.utc).isoformat()
        update_data["resolved_by"] = current_user["user_id"]
    
    if update_data:
        await db.incidents.update_one({"id": incident_id}, {"$set": update_data})
        incident.update(update_data)
    
    if isinstance(incident.get("created_at"), str):
        incident["created_at"] = datetime.fromisoformat(incident["created_at"])
    if incident.get("resolved_at") and isinstance(incident.get("resolved_at"), str):
        incident["resolved_at"] = datetime.fromisoformat(incident["resolved_at"])
    
    return incident

@router.delete("/{incident_id}")
async def delete_incident(incident_id: str, current_user: dict = Depends(get_current_user)):
    result = await db.incidents.delete_one({"id": incident_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Incident not found")
    return {"message": "Incident deleted successfully"}

@router.get("/stats/{event_id}")
async def get_incident_stats(event_id: str, current_user: dict = Depends(get_current_user)):
    incidents = await db.incidents.find({"event_id": event_id}, {"_id": 0}).to_list(1000)
    
    total = len(incidents)
    by_status = {}
    by_severity = {}
    by_category = {}
    
    for incident in incidents:
        status = incident.get("status", "open")
        severity = incident.get("severity", "medium")
        category = incident.get("category", "other")
        
        by_status[status] = by_status.get(status, 0) + 1
        by_severity[severity] = by_severity.get(severity, 0) + 1
        by_category[category] = by_category.get(category, 0) + 1
    
    return {
        "total": total,
        "by_status": by_status,
        "by_severity": by_severity,
        "by_category": by_category
    }
