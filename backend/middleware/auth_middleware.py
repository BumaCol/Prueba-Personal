from fastapi import HTTPException, Security, Depends
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from utils.auth import decode_token
from functools import wraps

security = HTTPBearer()

# Role hierarchy and permissions
ROLE_PERMISSIONS = {
    "super_admin": ["*", "inventory:delete", "staff:delete"],  # All permissions including delete
    "admin_ops": [
        "events:*", "staff:*", "inventory:*", "incidents:*", 
        "attendance:*", "shifts:*", "dashboard:read", "reports:*"
    ],
    "coordinador": [
        "events:read", "events:update", 
        "staff:read", "staff:update",
        "attendance:*", "shifts:*",
        "incidents:*", "dashboard:read"
    ],
    "bodega": [
        "inventory:*", "movements:*", "dashboard:read"
    ],
    "comercial": [
        "events:read", "staff:read", "dashboard:read", "reports:read"
    ],
    "contabilidad": [
        "events:read", "staff:read", "inventory:read", 
        "movements:read", "dashboard:read", "reports:*"
    ],
    "luuper": [
        "events:read", "attendance:read", "shifts:read"
    ]
}

def has_permission(user_role: str, required_permission: str) -> bool:
    """Check if a role has a specific permission"""
    if user_role not in ROLE_PERMISSIONS:
        return False
    
    permissions = ROLE_PERMISSIONS[user_role]
    
    # Super admin has all permissions
    if "*" in permissions:
        return True
    
    # Check for exact permission
    if required_permission in permissions:
        return True
    
    # Check for wildcard permissions (e.g., "events:*" matches "events:read")
    resource = required_permission.split(":")[0]
    if f"{resource}:*" in permissions:
        return True
    
    return False

async def get_current_user(credentials: HTTPAuthorizationCredentials = Security(security)):
    token = credentials.credentials
    payload = decode_token(token)
    if payload is None:
        raise HTTPException(status_code=401, detail="Invalid or expired token")
    return payload

def require_role(allowed_roles: list):
    """Dependency to require specific roles"""
    async def role_checker(current_user: dict = Depends(get_current_user)):
        if current_user.get("role") not in allowed_roles:
            raise HTTPException(status_code=403, detail="Insufficient permissions")
        return current_user
    return role_checker

def require_permission(permission: str):
    """Dependency to require specific permission"""
    async def permission_checker(current_user: dict = Depends(get_current_user)):
        user_role = current_user.get("role")
        if not has_permission(user_role, permission):
            raise HTTPException(
                status_code=403, 
                detail=f"Permission denied. Required: {permission}"
            )
        return current_user
    return permission_checker

# Role constants for convenience
class Roles:
    SUPER_ADMIN = "super_admin"
    ADMIN_OPS = "admin_ops"
    COORDINADOR = "coordinador"
    BODEGA = "bodega"
    COMERCIAL = "comercial"
    CONTABILIDAD = "contabilidad"
    LUUPER = "luuper"
    
    # Role groups
    ADMINS = [SUPER_ADMIN, ADMIN_OPS]
    MANAGEMENT = [SUPER_ADMIN, ADMIN_OPS, COORDINADOR]
    INVENTORY_ACCESS = [SUPER_ADMIN, ADMIN_OPS, BODEGA, CONTABILIDAD]
    ALL = [SUPER_ADMIN, ADMIN_OPS, COORDINADOR, BODEGA, COMERCIAL, CONTABILIDAD, LUUPER]

