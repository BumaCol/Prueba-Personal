"""
Enhanced models for Shifts, Attendance and Inventory Kits
"""
from pydantic import BaseModel, Field
from typing import Optional, List
from datetime import datetime, timezone
import uuid

# =====================================================
# SHIFT ASSIGNMENT MODELS (Range-based)
# =====================================================

class ShiftAssignmentCreate(BaseModel):
    """Create shift assignment for employee(s) with date range"""
    event_id: str
    staff_ids: List[str]  # Multiple employees can be assigned at once
    start_date: str  # YYYY-MM-DD
    end_date: str    # YYYY-MM-DD
    start_time: str  # HH:MM (e.g., "07:00")
    end_time: str    # HH:MM (e.g., "19:00")
    zone: Optional[str] = ""
    notes: Optional[str] = ""

class ShiftAssignment(BaseModel):
    """Individual shift assignment record"""
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    event_id: str
    staff_id: str
    staff_name: str
    staff_document: str
    start_date: str
    end_date: str
    start_time: str
    end_time: str
    zone: Optional[str] = ""
    notes: Optional[str] = ""
    status: str = "active"  # active, cancelled
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    created_by: str = ""

# =====================================================
# ATTENDANCE MODELS (Check-in/Check-out)
# =====================================================

class AttendanceCheckIn(BaseModel):
    """Check-in data"""
    event_id: str
    staff_id: str
    date: str  # YYYY-MM-DD
    items_delivered: Optional[List[dict]] = []  # [{item_id, quantity}]

class AttendanceCheckOut(BaseModel):
    """Check-out data with item returns"""
    items_returned: List[dict] = []  # [{item_id, quantity, status: "returned"|"used"|"damaged"|"lost"}]
    notes: Optional[str] = ""

class AttendanceRecord(BaseModel):
    """Full attendance record"""
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    event_id: str
    staff_id: str
    staff_name: str
    staff_document: str
    date: str
    shift_start_time: str  # Expected start time from shift
    shift_end_time: str    # Expected end time from shift
    check_in_time: Optional[str] = None  # Actual check-in time HH:MM:SS
    check_out_time: Optional[str] = None  # Actual check-out time HH:MM:SS
    status: str = "pending"  # pending, present, absent
    is_late: bool = False
    late_minutes: int = 0
    items_delivered: List[dict] = []  # Items given at check-in
    items_returned: List[dict] = []   # Items status at check-out
    notes: Optional[str] = ""
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    created_by: str = ""
    checked_in_by: Optional[str] = None
    checked_out_by: Optional[str] = None

# =====================================================
# INVENTORY KIT MODELS
# =====================================================

class KitItem(BaseModel):
    """Item in a kit"""
    item_id: str
    item_name: str
    quantity: int

class KitCreate(BaseModel):
    """Create a new kit"""
    name: str  # e.g., "KIT VIP 1", "KIT Tarima Principal"
    description: Optional[str] = ""
    items: List[KitItem]

class Kit(KitCreate):
    """Kit model"""
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    active: bool = True
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    created_by: str = ""

# =====================================================
# INVENTORY ASSIGNMENT TRACKING
# =====================================================

class InventoryAssignment(BaseModel):
    """Track item assignments to staff"""
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    item_id: str
    item_name: str
    staff_id: str
    staff_name: str
    event_id: str
    attendance_id: str
    quantity: int
    unit_cost: float
    total_value: float
    status: str = "assigned"  # assigned, returned, used, damaged, lost
    assigned_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    returned_at: Optional[datetime] = None
    notes: Optional[str] = ""
