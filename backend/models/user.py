from pydantic import BaseModel, EmailStr, Field
from typing import Optional, List
from datetime import datetime, timezone
import uuid

class UserRole:
    SUPER_ADMIN = "super_admin"
    ADMIN_OPS = "admin_ops"
    COORDINADOR = "coordinador"
    BODEGA = "bodega"
    COMERCIAL = "comercial"
    CONTABILIDAD = "contabilidad"
    LUUPER = "luuper"

class UserBase(BaseModel):
    email: EmailStr
    full_name: str
    role: str
    active: bool = True

class UserCreate(BaseModel):
    email: EmailStr
    password: str
    full_name: str
    role: str = UserRole.LUUPER

class UserLogin(BaseModel):
    email: EmailStr
    password: str

class User(UserBase):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class UserResponse(UserBase):
    id: str

class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserResponse
