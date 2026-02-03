"""
Audit and notification helpers for the application
"""
from database import get_db
from datetime import datetime, timezone
import uuid

db = get_db()

async def log_audit(action: str, resource: str, resource_id: str, user_id: str, details: dict = None):
    """Create an audit log entry"""
    audit_entry = {
        "id": str(uuid.uuid4()),
        "action": action,
        "resource": resource,
        "resource_id": resource_id,
        "user_id": user_id,
        "details": details or {},
        "timestamp": datetime.now(timezone.utc).isoformat()
    }
    await db.audit_logs.insert_one(audit_entry)
    return audit_entry

async def create_notification(
    notification_type: str,
    title: str,
    message: str,
    severity: str = "info",
    link: str = None,
    target_roles: list = None,
    target_users: list = None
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

async def notify_critical_incident(incident: dict):
    """Send notifications for critical incidents"""
    severity = incident.get("severity", "medium")
    
    if severity in ["critical", "high"]:
        await create_notification(
            notification_type="incident",
            title=f"Incidente {severity.upper()}: {incident.get('title', 'Sin título')}",
            message=incident.get("description", "")[:100] + "...",
            severity="error" if severity == "critical" else "warning",
            link=f"/incidents?id={incident.get('id')}",
            target_roles=["super_admin", "admin_ops", "coordinador"]
        )

async def notify_event_status_change(event: dict, old_status: str, new_status: str, user_id: str):
    """Notify when event status changes"""
    status_labels = {
        "planning": "Planeación",
        "executing": "En Ejecución",
        "closed": "Cerrado"
    }
    
    await create_notification(
        notification_type="event_update",
        title=f"Evento '{event.get('name')}' cambió de estado",
        message=f"Estado cambiado de {status_labels.get(old_status, old_status)} a {status_labels.get(new_status, new_status)}",
        severity="info",
        link=f"/events/{event.get('id')}",
        target_roles=["super_admin", "admin_ops", "coordinador"]
    )

async def notify_low_stock(item: dict):
    """Notify when item reaches low stock"""
    await create_notification(
        notification_type="stock_alert",
        title="Alerta de Stock Bajo" if item["current_stock"] > 0 else "Sin Stock",
        message=f"{item['name']} tiene {item['current_stock']} {item['unit']} (mínimo: {item['min_stock']})",
        severity="error" if item["current_stock"] == 0 else "warning",
        link=f"/inventory?item={item['id']}",
        target_roles=["super_admin", "admin_ops", "bodega"]
    )
