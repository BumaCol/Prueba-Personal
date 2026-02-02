from pydantic import BaseModel, Field
from typing import Optional, List
from datetime import datetime, timezone
import uuid

class IncidentSeverity:
    LOW = "low"
    MEDIUM = "medium"
    HIGH = "high"
    CRITICAL = "critical"

class IncidentStatus:
    OPEN = "open"
    IN_PROGRESS = "in_progress"
    RESOLVED = "resolved"
    CLOSED = "closed"

class IncidentCategory:
    SAFETY = "safety"
    EQUIPMENT = "equipment"
    WASTE = "waste"
    STAFF = "staff"
    ATTENDEE = "attendee"
    INFRASTRUCTURE = "infrastructure"
    OTHER = "other"

class IncidentBase(BaseModel):
    event_id: str
    title: str
    description: str
    category: str
    severity: str = IncidentSeverity.MEDIUM
    status: str = IncidentStatus.OPEN
    zone: Optional[str] = ""
    latitude: Optional[float] = None
    longitude: Optional[float] = None
    photos: Optional[List[str]] = []
    assigned_to: Optional[str] = None
    resolution_notes: Optional[str] = ""

class IncidentCreate(IncidentBase):
    pass

class Incident(IncidentBase):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    created_by: str
    resolved_at: Optional[datetime] = None
    resolved_by: Optional[str] = None

class IncidentUpdate(BaseModel):
    title: Optional[str] = None
    description: Optional[str] = None
    category: Optional[str] = None
    severity: Optional[str] = None
    status: Optional[str] = None
    zone: Optional[str] = None
    assigned_to: Optional[str] = None
    resolution_notes: Optional[str] = None
