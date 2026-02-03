from fastapi import APIRouter, HTTPException, Depends
from typing import List, Optional
from pydantic import BaseModel
from middleware.auth_middleware import get_current_user
from database import get_db
from datetime import datetime, timezone
import uuid

router = APIRouter()
db = get_db()

# Models
class NotificationCreate(BaseModel):
    type: str  # stock_alert, incident, shift_reminder, event_update
    title: str
    message: str
    severity: str = "info"  # info, warning, error
    link: Optional[str] = None
    target_roles: Optional[List[str]] = None
    target_users: Optional[List[str]] = None

class NotificationResponse(BaseModel):
    id: str
    type: str
    title: str
    message: str
    severity: str
    link: Optional[str]
    read: bool
    created_at: str

# Helper to create notifications
async def create_notification(
    notification_type: str,
    title: str,
    message: str,
    severity: str = "info",
    link: str = None,
    target_roles: List[str] = None,
    target_users: List[str] = None
):
    """Create a notification for specified users/roles"""
    notification = {
        "id": str(uuid.uuid4()),
        "type": notification_type,
        "title": title,
        "message": message,
        "severity": severity,
        "link": link,
        "target_roles": target_roles or [],
        "target_users": target_users or [],
        "read_by": [],
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    await db.notifications.insert_one(notification)
    return notification

# Check and generate stock alerts
async def check_stock_alerts():
    """Check for low stock items and create alerts"""
    items = await db.items.find({}, {"_id": 0}).to_list(1000)
    
    alerts_created = 0
    for item in items:
        if item["current_stock"] <= item["min_stock"]:
            # Check if alert already exists for this item today
            today = datetime.now(timezone.utc).date().isoformat()
            existing = await db.notifications.find_one({
                "type": "stock_alert",
                "link": f"/inventory?item={item['id']}",
                "created_at": {"$regex": f"^{today}"}
            })
            
            if not existing:
                severity = "error" if item["current_stock"] == 0 else "warning"
                await create_notification(
                    notification_type="stock_alert",
                    title="Alerta de Stock Bajo" if item["current_stock"] > 0 else "Sin Stock",
                    message=f"{item['name']} tiene {item['current_stock']} {item['unit']} (mínimo: {item['min_stock']})",
                    severity=severity,
                    link=f"/inventory?item={item['id']}",
                    target_roles=["super_admin", "admin_ops", "bodega"]
                )
                alerts_created += 1
    
    return alerts_created

# Endpoints
@router.get("/", response_model=List[NotificationResponse])
async def get_notifications(
    unread_only: bool = False,
    limit: int = 50,
    current_user: dict = Depends(get_current_user)
):
    """Get notifications for the current user"""
    user_id = current_user["user_id"]
    user_role = current_user["role"]
    
    # Build query
    query = {
        "$or": [
            {"target_users": user_id},
            {"target_roles": user_role},
            {"target_users": [], "target_roles": []}  # Global notifications
        ]
    }
    
    if unread_only:
        query["read_by"] = {"$ne": user_id}
    
    notifications = await db.notifications.find(query, {"_id": 0}).sort("created_at", -1).to_list(limit)
    
    result = []
    for notif in notifications:
        result.append(NotificationResponse(
            id=notif["id"],
            type=notif["type"],
            title=notif["title"],
            message=notif["message"],
            severity=notif["severity"],
            link=notif.get("link"),
            read=user_id in notif.get("read_by", []),
            created_at=notif["created_at"]
        ))
    
    return result

@router.get("/unread-count")
async def get_unread_count(current_user: dict = Depends(get_current_user)):
    """Get count of unread notifications"""
    user_id = current_user["user_id"]
    user_role = current_user["role"]
    
    query = {
        "$or": [
            {"target_users": user_id},
            {"target_roles": user_role},
            {"target_users": [], "target_roles": []}
        ],
        "read_by": {"$ne": user_id}
    }
    
    count = await db.notifications.count_documents(query)
    return {"unread_count": count}

@router.post("/{notification_id}/read")
async def mark_as_read(notification_id: str, current_user: dict = Depends(get_current_user)):
    """Mark a notification as read"""
    user_id = current_user["user_id"]
    
    result = await db.notifications.update_one(
        {"id": notification_id},
        {"$addToSet": {"read_by": user_id}}
    )
    
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Notification not found")
    
    return {"message": "Marked as read"}

@router.post("/read-all")
async def mark_all_as_read(current_user: dict = Depends(get_current_user)):
    """Mark all notifications as read"""
    user_id = current_user["user_id"]
    user_role = current_user["role"]
    
    query = {
        "$or": [
            {"target_users": user_id},
            {"target_roles": user_role},
            {"target_users": [], "target_roles": []}
        ]
    }
    
    result = await db.notifications.update_many(
        query,
        {"$addToSet": {"read_by": user_id}}
    )
    
    return {"message": f"Marked {result.modified_count} notifications as read"}

@router.post("/check-alerts")
async def trigger_alert_check(current_user: dict = Depends(get_current_user)):
    """Manually trigger alert checks (admin only)"""
    if current_user["role"] not in ["super_admin", "admin_ops"]:
        raise HTTPException(status_code=403, detail="Admin access required")
    
    stock_alerts = await check_stock_alerts()
    
    return {
        "message": "Alert check completed",
        "stock_alerts_created": stock_alerts
    }

@router.post("/")
async def create_manual_notification(
    notification: NotificationCreate,
    current_user: dict = Depends(get_current_user)
):
    """Create a manual notification (admin only)"""
    if current_user["role"] not in ["super_admin", "admin_ops"]:
        raise HTTPException(status_code=403, detail="Admin access required")
    
    notif = await create_notification(
        notification_type=notification.type,
        title=notification.title,
        message=notification.message,
        severity=notification.severity,
        link=notification.link,
        target_roles=notification.target_roles,
        target_users=notification.target_users
    )
    
    return {"message": "Notification created", "id": notif["id"]}
