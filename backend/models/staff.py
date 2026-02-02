from pydantic import BaseModel, EmailStr, Field
from typing import Optional, List
from datetime import datetime, timezone, date
import uuid

class StaffStatus:
    ACTIVE = "active"
    INACTIVE = "inactive"
    ON_LEAVE = "on_leave"
    ABSENT = "absent"

class OperativeRole:
    OPERARIO_LIDER = "operario_lider"
    SUPERVISOR = "supervisor"
    COORDINADOR = "coordinador"
    PERSONAL_ASEO = "personal_aseo"
    ACOMODADOR = "acomodador"

class DocumentType:
    CC = "cc"
    CE = "ce"
    TI = "ti"
    PASSPORT = "passport"

class Gender:
    MALE = "male"
    FEMALE = "female"
    OTHER = "other"

class StaffBase(BaseModel):
    full_name: str
    document_type: Optional[str] = "cc"
    document_number: Optional[str] = ""
    gender: Optional[str] = "male"
    birth_date: Optional[str] = ""
    phone: str
    email: EmailStr
    bank_name: Optional[str] = ""
    account_number: Optional[str] = ""
    emergency_contact_name: Optional[str] = ""
    emergency_contact_phone: Optional[str] = ""
    blood_type: Optional[str] = ""
    has_illness: bool = False
    illness_description: Optional[str] = ""
    takes_medication: bool = False
    medication_description: Optional[str] = ""
    address: Optional[str] = ""
    has_experience: bool = False
    experience_description: Optional[str] = ""
    current_occupation: Optional[str] = ""
    uniform_size: str = "M"
    operative_role: Optional[str] = "personal_aseo"
    status: str = StaffStatus.ACTIVE
    event_history: Optional[List[str]] = []
    current_event: Optional[str] = None
    notes: Optional[str] = ""
    documents: Optional[List[dict]] = []

class StaffCreate(StaffBase):
    pass

class Staff(StaffBase):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    updated_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class StaffUpdate(BaseModel):
    full_name: Optional[str] = None
    document_type: Optional[str] = None
    document_number: Optional[str] = None
    gender: Optional[str] = None
    birth_date: Optional[str] = None
    phone: Optional[str] = None
    email: Optional[EmailStr] = None
    bank_name: Optional[str] = None
    account_number: Optional[str] = None
    emergency_contact_name: Optional[str] = None
    emergency_contact_phone: Optional[str] = None
    blood_type: Optional[str] = None
    has_illness: Optional[bool] = None
    illness_description: Optional[str] = None
    takes_medication: Optional[bool] = None
    medication_description: Optional[str] = None
    address: Optional[str] = None
    has_experience: Optional[bool] = None
    experience_description: Optional[str] = None
    current_occupation: Optional[str] = None
    uniform_size: Optional[str] = None
    operative_role: Optional[str] = None
    status: Optional[str] = None
    event_history: Optional[List[str]] = None
    current_event: Optional[str] = None
    notes: Optional[str] = None
    documents: Optional[List[dict]] = None

class ShiftBase(BaseModel):
    event_id: str
    name: str
    start_time: str
    end_time: str
    zone: Optional[str] = ""
    capacity: int
    date: str

class ShiftCreate(ShiftBase):
    pass

class Shift(ShiftBase):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    assigned_staff: List[dict] = []
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class ShiftAssignment(BaseModel):
    shift_id: str
    staff_id: str

class AttendanceRecord(BaseModel):
    event_id: str
    staff_id: str
    date: str
    status: str  # present, absent, late
    notes: Optional[str] = ""

class AttendanceCreate(AttendanceRecord):
    pass

class Attendance(AttendanceRecord):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    created_by: str
