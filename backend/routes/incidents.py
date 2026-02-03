from fastapi import APIRouter, HTTPException, Depends, UploadFile, File
from typing import List, Optional
from models.incident import Incident, IncidentCreate, IncidentUpdate
from middleware.auth_middleware import get_current_user
from database import get_db
from datetime import datetime, timezone
from utils.audit_helpers import log_audit, notify_critical_incident
import uuid
import base64
import io

router = APIRouter()
db = get_db()

@router.post("/", response_model=Incident)
@router.post("", response_model=Incident, include_in_schema=False)
async def create_incident(incident_data: IncidentCreate, current_user: dict = Depends(get_current_user)):
    incident = Incident(**incident_data.model_dump(), created_by=current_user["user_id"])
    
    incident_dict = incident.model_dump()
    incident_dict["created_at"] = incident_dict["created_at"].isoformat()
    if incident_dict.get("resolved_at"):
        incident_dict["resolved_at"] = incident_dict["resolved_at"].isoformat()
    
    await db.incidents.insert_one(incident_dict)
    
    # Log audit
    await log_audit(
        action="CREATE",
        resource="incident",
        resource_id=incident.id,
        user_id=current_user["user_id"],
        details={"title": incident.title, "severity": incident.severity, "category": incident.category}
    )
    
    # Notify if critical or high severity
    await notify_critical_incident(incident_dict)
    
    return incident

@router.get("/", response_model=List[Incident])
@router.get("", response_model=List[Incident], include_in_schema=False)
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
    
    old_status = incident.get("status")
    old_severity = incident.get("severity")
    
    update_data = {k: v for k, v in incident_data.model_dump().items() if v is not None}
    
    # If status changed to resolved, record resolution time
    if update_data.get("status") == "resolved" and incident.get("status") != "resolved":
        update_data["resolved_at"] = datetime.now(timezone.utc).isoformat()
        update_data["resolved_by"] = current_user["user_id"]
    
    if update_data:
        await db.incidents.update_one({"id": incident_id}, {"$set": update_data})
        incident.update(update_data)
        
        # Log audit
        await log_audit(
            action="UPDATE",
            resource="incident",
            resource_id=incident_id,
            user_id=current_user["user_id"],
            details=update_data
        )
        
        # Notify if severity was upgraded to critical/high
        if update_data.get("severity") in ["critical", "high"] and old_severity not in ["critical", "high"]:
            await notify_critical_incident(incident)
    
    if isinstance(incident.get("created_at"), str):
        incident["created_at"] = datetime.fromisoformat(incident["created_at"])
    if incident.get("resolved_at") and isinstance(incident.get("resolved_at"), str):
        incident["resolved_at"] = datetime.fromisoformat(incident["resolved_at"])
    
    return incident

@router.delete("/{incident_id}")
async def delete_incident(incident_id: str, current_user: dict = Depends(get_current_user)):
    incident = await db.incidents.find_one({"id": incident_id}, {"_id": 0})
    if not incident:
        raise HTTPException(status_code=404, detail="Incident not found")
    
    result = await db.incidents.delete_one({"id": incident_id})
    
    # Log audit
    await log_audit(
        action="DELETE",
        resource="incident",
        resource_id=incident_id,
        user_id=current_user["user_id"],
        details={"title": incident.get("title")}
    )
    
    return {"message": "Incident deleted successfully"}

# Photo upload endpoint
@router.post("/{incident_id}/photos")
async def upload_incident_photo(
    incident_id: str,
    file: UploadFile = File(...),
    current_user: dict = Depends(get_current_user)
):
    """Upload a photo for an incident"""
    incident = await db.incidents.find_one({"id": incident_id}, {"_id": 0})
    if not incident:
        raise HTTPException(status_code=404, detail="Incident not found")
    
    # Validate file type
    allowed_types = ["image/jpeg", "image/png", "image/webp", "image/gif"]
    if file.content_type not in allowed_types:
        raise HTTPException(status_code=400, detail="Solo se permiten imágenes (JPEG, PNG, WebP, GIF)")
    
    # Read and validate file size (max 5MB)
    content = await file.read()
    if len(content) > 5 * 1024 * 1024:
        raise HTTPException(status_code=400, detail="El archivo no puede exceder 5MB")
    
    # Convert to base64
    base64_content = base64.b64encode(content).decode('utf-8')
    
    # Create photo record
    photo = {
        "id": str(uuid.uuid4()),
        "filename": file.filename,
        "content_type": file.content_type,
        "data": base64_content,
        "uploaded_at": datetime.now(timezone.utc).isoformat(),
        "uploaded_by": current_user["user_id"]
    }
    
    # Add to incident photos array
    photos = incident.get("photos", [])
    if isinstance(photos, list) and all(isinstance(p, str) for p in photos):
        # Old format - convert to new format
        photos = []
    photos.append(photo)
    
    await db.incidents.update_one({"id": incident_id}, {"$set": {"photos": photos}})
    
    # Log audit
    await log_audit(
        action="UPLOAD_PHOTO",
        resource="incident",
        resource_id=incident_id,
        user_id=current_user["user_id"],
        details={"filename": file.filename}
    )
    
    return {
        "message": "Photo uploaded successfully",
        "photo": {
            "id": photo["id"],
            "filename": photo["filename"],
            "uploaded_at": photo["uploaded_at"]
        }
    }

@router.get("/{incident_id}/photos")
async def get_incident_photos(incident_id: str, current_user: dict = Depends(get_current_user)):
    """Get all photos for an incident"""
    incident = await db.incidents.find_one({"id": incident_id}, {"_id": 0})
    if not incident:
        raise HTTPException(status_code=404, detail="Incident not found")
    
    photos = incident.get("photos", [])
    
    # Return metadata only (without base64 data for listing)
    result = []
    for photo in photos:
        if isinstance(photo, dict):
            result.append({
                "id": photo.get("id"),
                "filename": photo.get("filename"),
                "content_type": photo.get("content_type"),
                "uploaded_at": photo.get("uploaded_at")
            })
    
    return result

@router.get("/{incident_id}/photos/{photo_id}")
async def get_incident_photo(
    incident_id: str,
    photo_id: str,
    current_user: dict = Depends(get_current_user)
):
    """Get a specific photo with full data"""
    incident = await db.incidents.find_one({"id": incident_id}, {"_id": 0})
    if not incident:
        raise HTTPException(status_code=404, detail="Incident not found")
    
    photos = incident.get("photos", [])
    photo = next((p for p in photos if isinstance(p, dict) and p.get("id") == photo_id), None)
    
    if not photo:
        raise HTTPException(status_code=404, detail="Photo not found")
    
    # Return with base64 data
    return {
        "id": photo.get("id"),
        "filename": photo.get("filename"),
        "content_type": photo.get("content_type"),
        "data": photo.get("data"),
        "uploaded_at": photo.get("uploaded_at")
    }

@router.delete("/{incident_id}/photos/{photo_id}")
async def delete_incident_photo(
    incident_id: str,
    photo_id: str,
    current_user: dict = Depends(get_current_user)
):
    """Delete a photo from an incident"""
    incident = await db.incidents.find_one({"id": incident_id}, {"_id": 0})
    if not incident:
        raise HTTPException(status_code=404, detail="Incident not found")
    
    photos = incident.get("photos", [])
    new_photos = [p for p in photos if not (isinstance(p, dict) and p.get("id") == photo_id)]
    
    if len(new_photos) == len(photos):
        raise HTTPException(status_code=404, detail="Photo not found")
    
    await db.incidents.update_one({"id": incident_id}, {"$set": {"photos": new_photos}})
    
    # Log audit
    await log_audit(
        action="DELETE_PHOTO",
        resource="incident",
        resource_id=incident_id,
        user_id=current_user["user_id"],
        details={"photo_id": photo_id}
    )
    
    return {"message": "Photo deleted successfully"}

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
