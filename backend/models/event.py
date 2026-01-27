from pydantic import BaseModel, Field
from typing import Optional, List
from datetime import datetime, timezone
import uuid

class EventStatus:
    PLANNING = "planning"
    EXECUTING = "executing"
    CLOSED = "closed"

class EventBase(BaseModel):
    name: str
    client: str
    location: str
    start_date: str
    end_date: str
    estimated_attendance: int
    event_type: str
    budget: Optional[float] = 0.0
    responsible: str
    status: str = EventStatus.PLANNING

class EventCreate(EventBase):
    pass

class Event(EventBase):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    created_by: str

class EventUpdate(BaseModel):
    name: Optional[str] = None
    client: Optional[str] = None
    location: Optional[str] = None
    start_date: Optional[str] = None
    end_date: Optional[str] = None
    estimated_attendance: Optional[int] = None
    event_type: Optional[str] = None
    budget: Optional[float] = None
    responsible: Optional[str] = None
    status: Optional[str] = None
