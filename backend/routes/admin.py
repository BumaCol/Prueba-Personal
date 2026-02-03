from fastapi import APIRouter, HTTPException, Depends
from typing import List, Optional
from pydantic import BaseModel, EmailStr
from middleware.auth_middleware import get_current_user, require_permission, require_role, Roles
from utils.auth import get_password_hash
from database import get_db
from datetime import datetime, timezone
import uuid

router = APIRouter()
db = get_db()

# Models
class UserCreateAdmin(BaseModel):
    email: EmailStr
    password: str
    full_name: str
    role: str

class UserUpdateAdmin(BaseModel):
    full_name: Optional[str] = None
    role: Optional[str] = None
    active: Optional[bool] = None

class UserListResponse(BaseModel):
    id: str
    email: str
    full_name: str
    role: str
    active: bool
    created_at: str

class PasswordChange(BaseModel):
    new_password: str

# Audit log helper
async def log_audit(action: str, resource: str, resource_id: str, user_id: str, details: dict = None):
    """Create an audit log entry"""
    audit_entry = {
        "id": str(uuid.uuid4()),
        "action": action,
        "resource": resource,
        "resource_id": resource_id,
        "user_id": user_id,
        "details": details or {},
        "timestamp": datetime.now(timezone.utc).isoformat(),
        "ip_address": None  # Could be extracted from request in real scenario
    }
    await db.audit_logs.insert_one(audit_entry)
    return audit_entry

# User Management Endpoints
@router.get("/users", response_model=List[UserListResponse])
async def list_users(
    role: str = None,
    active: bool = None,
    current_user: dict = Depends(require_role(Roles.ADMINS))
):
    """List all users (admin only)"""
    query = {}
    if role:
        query["role"] = role
    if active is not None:
        query["active"] = active
    
    users = await db.users.find(query, {"_id": 0, "password": 0}).to_list(1000)
    
    result = []
    for user in users:
        result.append(UserListResponse(
            id=user["id"],
            email=user["email"],
            full_name=user["full_name"],
            role=user["role"],
            active=user.get("active", True),
            created_at=user.get("created_at", "")
        ))
    
    return result

@router.post("/users", response_model=UserListResponse)
async def create_user(
    user_data: UserCreateAdmin,
    current_user: dict = Depends(require_role(Roles.ADMINS))
):
    """Create a new user (admin only)"""
    # Check if email exists
    existing = await db.users.find_one({"email": user_data.email}, {"_id": 0})
    if existing:
        raise HTTPException(status_code=400, detail="Email already registered")
    
    # Validate role
    valid_roles = [Roles.SUPER_ADMIN, Roles.ADMIN_OPS, Roles.COORDINADOR, 
                   Roles.BODEGA, Roles.COMERCIAL, Roles.CONTABILIDAD, Roles.LUUPER]
    if user_data.role not in valid_roles:
        raise HTTPException(status_code=400, detail=f"Invalid role. Must be one of: {valid_roles}")
    
    # Create user
    user_id = str(uuid.uuid4())
    hashed_password = get_password_hash(user_data.password)
    
    new_user = {
        "id": user_id,
        "email": user_data.email,
        "full_name": user_data.full_name,
        "role": user_data.role,
        "active": True,
        "password": hashed_password,
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    
    await db.users.insert_one(new_user)
    
    # Log audit
    await log_audit(
        action="CREATE",
        resource="user",
        resource_id=user_id,
        user_id=current_user["user_id"],
        details={"email": user_data.email, "role": user_data.role}
    )
    
    return UserListResponse(
        id=user_id,
        email=user_data.email,
        full_name=user_data.full_name,
        role=user_data.role,
        active=True,
        created_at=new_user["created_at"]
    )

@router.get("/users/{user_id}", response_model=UserListResponse)
async def get_user(
    user_id: str,
    current_user: dict = Depends(require_role(Roles.ADMINS))
):
    """Get a specific user (admin only)"""
    user = await db.users.find_one({"id": user_id}, {"_id": 0, "password": 0})
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    
    return UserListResponse(
        id=user["id"],
        email=user["email"],
        full_name=user["full_name"],
        role=user["role"],
        active=user.get("active", True),
        created_at=user.get("created_at", "")
    )

@router.put("/users/{user_id}", response_model=UserListResponse)
async def update_user(
    user_id: str,
    user_data: UserUpdateAdmin,
    current_user: dict = Depends(require_role(Roles.ADMINS))
):
    """Update a user (admin only)"""
    user = await db.users.find_one({"id": user_id}, {"_id": 0})
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    
    # Build update data
    update_data = {}
    if user_data.full_name is not None:
        update_data["full_name"] = user_data.full_name
    if user_data.role is not None:
        valid_roles = [Roles.SUPER_ADMIN, Roles.ADMIN_OPS, Roles.COORDINADOR, 
                       Roles.BODEGA, Roles.COMERCIAL, Roles.CONTABILIDAD, Roles.LUUPER]
        if user_data.role not in valid_roles:
            raise HTTPException(status_code=400, detail=f"Invalid role")
        update_data["role"] = user_data.role
    if user_data.active is not None:
        update_data["active"] = user_data.active
    
    if update_data:
        await db.users.update_one({"id": user_id}, {"$set": update_data})
        
        # Log audit
        await log_audit(
            action="UPDATE",
            resource="user",
            resource_id=user_id,
            user_id=current_user["user_id"],
            details=update_data
        )
    
    # Get updated user
    updated_user = await db.users.find_one({"id": user_id}, {"_id": 0, "password": 0})
    
    return UserListResponse(
        id=updated_user["id"],
        email=updated_user["email"],
        full_name=updated_user["full_name"],
        role=updated_user["role"],
        active=updated_user.get("active", True),
        created_at=updated_user.get("created_at", "")
    )

@router.post("/users/{user_id}/reset-password")
async def reset_user_password(
    user_id: str,
    password_data: PasswordChange,
    current_user: dict = Depends(require_role(Roles.ADMINS))
):
    """Reset a user's password (admin only)"""
    user = await db.users.find_one({"id": user_id}, {"_id": 0})
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    
    hashed_password = get_password_hash(password_data.new_password)
    await db.users.update_one({"id": user_id}, {"$set": {"password": hashed_password}})
    
    # Log audit
    await log_audit(
        action="PASSWORD_RESET",
        resource="user",
        resource_id=user_id,
        user_id=current_user["user_id"],
        details={"target_email": user["email"]}
    )
    
    return {"message": "Password reset successfully"}

@router.delete("/users/{user_id}")
async def delete_user(
    user_id: str,
    current_user: dict = Depends(require_role([Roles.SUPER_ADMIN]))
):
    """Delete a user (super admin only)"""
    user = await db.users.find_one({"id": user_id}, {"_id": 0})
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    
    # Prevent self-deletion
    if user_id == current_user["user_id"]:
        raise HTTPException(status_code=400, detail="Cannot delete your own account")
    
    await db.users.delete_one({"id": user_id})
    
    # Log audit
    await log_audit(
        action="DELETE",
        resource="user",
        resource_id=user_id,
        user_id=current_user["user_id"],
        details={"deleted_email": user["email"]}
    )
    
    return {"message": "User deleted successfully"}

# Roles endpoint
@router.get("/roles")
async def get_roles(current_user: dict = Depends(require_role(Roles.ADMINS))):
    """Get available roles and their permissions"""
    from middleware.auth_middleware import ROLE_PERMISSIONS
    
    roles_info = []
    for role, permissions in ROLE_PERMISSIONS.items():
        roles_info.append({
            "role": role,
            "label": role.replace("_", " ").title(),
            "permissions": permissions
        })
    
    return roles_info

# Audit Log Endpoints
@router.get("/audit-logs")
async def get_audit_logs(
    resource: str = None,
    action: str = None,
    user_id: str = None,
    limit: int = 100,
    current_user: dict = Depends(require_role(Roles.ADMINS))
):
    """Get audit logs (admin only)"""
    query = {}
    if resource:
        query["resource"] = resource
    if action:
        query["action"] = action
    if user_id:
        query["user_id"] = user_id
    
    logs = await db.audit_logs.find(query, {"_id": 0}).sort("timestamp", -1).to_list(limit)
    
    # Enrich with user info
    for log in logs:
        user = await db.users.find_one({"id": log["user_id"]}, {"_id": 0, "password": 0})
        if user:
            log["user_email"] = user["email"]
            log["user_name"] = user["full_name"]
    
    return logs

@router.get("/audit-logs/stats")
async def get_audit_stats(
    current_user: dict = Depends(require_role(Roles.ADMINS))
):
    """Get audit log statistics"""
    # Count by action
    pipeline_action = [
        {"$group": {"_id": "$action", "count": {"$sum": 1}}}
    ]
    by_action = await db.audit_logs.aggregate(pipeline_action).to_list(100)
    
    # Count by resource
    pipeline_resource = [
        {"$group": {"_id": "$resource", "count": {"$sum": 1}}}
    ]
    by_resource = await db.audit_logs.aggregate(pipeline_resource).to_list(100)
    
    # Recent activity (last 24 hours)
    from datetime import timedelta
    yesterday = (datetime.now(timezone.utc) - timedelta(hours=24)).isoformat()
    recent_count = await db.audit_logs.count_documents({"timestamp": {"$gte": yesterday}})
    
    # Total count
    total_count = await db.audit_logs.count_documents({})
    
    return {
        "total_logs": total_count,
        "recent_activity_24h": recent_count,
        "by_action": {item["_id"]: item["count"] for item in by_action},
        "by_resource": {item["_id"]: item["count"] for item in by_resource}
    }
