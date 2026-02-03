from pydantic import BaseModel, Field
from typing import Optional, List
from datetime import datetime, timezone
import uuid

class ItemCategory:
    CLEANING = "cleaning"
    EQUIPMENT = "equipment"
    SAFETY = "safety"
    BAGS = "bags"
    TOOLS = "tools"
    OTHER = "other"

class MovementType:
    IN = "in"
    OUT = "out"
    ADJUST = "adjust"
    TRANSFER = "transfer"

class ItemBase(BaseModel):
    code: str
    name: str
    description: Optional[str] = ""
    category: str
    unit: str
    unit_cost: float
    current_stock: int = 0
    assigned_stock: int = 0  # Items currently assigned to staff
    min_stock: int = 10
    location: Optional[str] = "Bodega Principal"

class ItemCreate(ItemBase):
    pass

class Item(ItemBase):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class ItemUpdate(BaseModel):
    name: Optional[str] = None
    description: Optional[str] = None
    category: Optional[str] = None
    unit: Optional[str] = None
    unit_cost: Optional[float] = None
    min_stock: Optional[int] = None
    location: Optional[str] = None

class MovementBase(BaseModel):
    item_id: str
    movement_type: str
    quantity: int
    event_id: Optional[str] = None
    reason: str
    notes: Optional[str] = ""

class MovementCreate(MovementBase):
    pass

class Movement(MovementBase):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    created_by: str
    previous_stock: int
    new_stock: int
