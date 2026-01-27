from pydantic import BaseModel, EmailStr, Field
from typing import Optional, List
from datetime import datetime, timezone
import uuid

class StaffStatus:
    ACTIVE = "active"
    INACTIVE = "inactive"

class StaffBase(BaseModel):
    full_name: str
    email: EmailStr
    phone: str
    city: str
    experience_years: Optional[int] = 0
    uniform_size: Optional[str] = "M"
    status: str = StaffStatus.ACTIVE
    availability: Optional[List[str]] = []

class StaffCreate(StaffBase):
    pass

class Staff(StaffBase):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class StaffUpdate(BaseModel):
    full_name: Optional[str] = None
    email: Optional[EmailStr] = None
    phone: Optional[str] = None
    city: Optional[str] = None
    experience_years: Optional[int] = None
    uniform_size: Optional[str] = None
    status: Optional[str] = None
    availability: Optional[List[str]] = None

class ShiftBase(BaseModel):
    event_id: str
    name: str
    start_time: str
    end_time: str
    zone: str
    capacity: int

class ShiftCreate(ShiftBase):
    pass

class Shift(ShiftBase):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    assigned_staff: List[str] = []
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class ShiftAssignment(BaseModel):
    shift_id: str
    staff_id: str
