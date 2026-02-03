from fastapi import APIRouter, HTTPException, Depends
from fastapi.responses import StreamingResponse
from typing import List
from models.event import Event, EventCreate, EventUpdate, ChecklistItemCreate, ChecklistItemUpdate
from middleware.auth_middleware import get_current_user
from database import get_db
from datetime import datetime
from reportlab.lib.pagesizes import letter, A4
from reportlab.lib import colors
from reportlab.lib.units import inch
from reportlab.platypus import SimpleDocTemplate, Table, TableStyle, Paragraph, Spacer, PageBreak
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.enums import TA_CENTER, TA_LEFT
from utils.audit_helpers import log_audit, notify_event_status_change
import io
import uuid

router = APIRouter()
db = get_db()

@router.post("/", response_model=Event)
@router.post("", response_model=Event, include_in_schema=False)
async def create_event(event_data: EventCreate, current_user: dict = Depends(get_current_user)):
    event = Event(**event_data.model_dump(), created_by=current_user["user_id"])
    
    event_dict = event.model_dump()
    event_dict["created_at"] = event_dict["created_at"].isoformat()
    
    await db.events.insert_one(event_dict)
    
    # Log audit
    await log_audit(
        action="CREATE",
        resource="event",
        resource_id=event.id,
        user_id=current_user["user_id"],
        details={"name": event.name, "client": event.client}
    )
    
    return event

@router.get("/", response_model=List[Event])
@router.get("", response_model=List[Event], include_in_schema=False)
async def get_events(current_user: dict = Depends(get_current_user)):
    events = await db.events.find({}, {"_id": 0}).to_list(1000)
    
    for event in events:
        if isinstance(event.get("created_at"), str):
            from datetime import datetime
            event["created_at"] = datetime.fromisoformat(event["created_at"])
    
    return events

@router.get("/{event_id}", response_model=Event)
async def get_event(event_id: str, current_user: dict = Depends(get_current_user)):
    event = await db.events.find_one({"id": event_id}, {"_id": 0})
    if not event:
        raise HTTPException(status_code=404, detail="Event not found")
    
    if isinstance(event.get("created_at"), str):
        from datetime import datetime
        event["created_at"] = datetime.fromisoformat(event["created_at"])
    
    return event

@router.put("/{event_id}", response_model=Event)
async def update_event(event_id: str, event_data: EventUpdate, current_user: dict = Depends(get_current_user)):
    event = await db.events.find_one({"id": event_id}, {"_id": 0})
    if not event:
        raise HTTPException(status_code=404, detail="Event not found")
    
    old_status = event.get("status")
    update_data = {k: v for k, v in event_data.model_dump().items() if v is not None}
    
    if update_data:
        await db.events.update_one({"id": event_id}, {"$set": update_data})
        
        # Log audit
        await log_audit(
            action="UPDATE",
            resource="event",
            resource_id=event_id,
            user_id=current_user["user_id"],
            details=update_data
        )
        
        # Notify if status changed
        if "status" in update_data and update_data["status"] != old_status:
            await notify_event_status_change(event, old_status, update_data["status"], current_user["user_id"])
        
        event.update(update_data)
    
    if isinstance(event.get("created_at"), str):
        from datetime import datetime
        event["created_at"] = datetime.fromisoformat(event["created_at"])
    
    return event

@router.delete("/{event_id}")
async def delete_event(event_id: str, current_user: dict = Depends(get_current_user)):
    event = await db.events.find_one({"id": event_id}, {"_id": 0})
    if not event:
        raise HTTPException(status_code=404, detail="Event not found")
    
    result = await db.events.delete_one({"id": event_id})
    
    # Log audit
    await log_audit(
        action="DELETE",
        resource="event",
        resource_id=event_id,
        user_id=current_user["user_id"],
        details={"name": event.get("name")}
    )
    
    return {"message": "Event deleted successfully"}

# Checklist endpoints
@router.post("/{event_id}/checklist")
async def add_checklist_item(event_id: str, item: ChecklistItemCreate, current_user: dict = Depends(get_current_user)):
    event = await db.events.find_one({"id": event_id}, {"_id": 0})
    if not event:
        raise HTTPException(status_code=404, detail="Event not found")
    
    checklists = event.get("checklists", {"pre_event": [], "during_event": [], "post_event": []})
    
    new_item = {
        "id": str(uuid.uuid4()),
        "description": item.description,
        "completed": False,
        "completed_by": None,
        "completed_at": None
    }
    
    if item.phase not in checklists:
        checklists[item.phase] = []
    
    checklists[item.phase].append(new_item)
    
    await db.events.update_one({"id": event_id}, {"$set": {"checklists": checklists}})
    
    return {"message": "Checklist item added", "item": new_item}

@router.put("/{event_id}/checklist/{item_id}")
async def update_checklist_item(event_id: str, item_id: str, update: ChecklistItemUpdate, current_user: dict = Depends(get_current_user)):
    event = await db.events.find_one({"id": event_id}, {"_id": 0})
    if not event:
        raise HTTPException(status_code=404, detail="Event not found")
    
    checklists = event.get("checklists", {})
    found = False
    
    for phase in checklists:
        for item in checklists[phase]:
            if item["id"] == item_id:
                item["completed"] = update.completed
                if update.completed:
                    item["completed_by"] = current_user["user_id"]
                    item["completed_at"] = datetime.now().isoformat()
                else:
                    item["completed_by"] = None
                    item["completed_at"] = None
                found = True
                break
        if found:
            break
    
    if not found:
        raise HTTPException(status_code=404, detail="Checklist item not found")
    
    await db.events.update_one({"id": event_id}, {"$set": {"checklists": checklists}})
    
    return {"message": "Checklist item updated"}

@router.delete("/{event_id}/checklist/{item_id}")
async def delete_checklist_item(event_id: str, item_id: str, current_user: dict = Depends(get_current_user)):
    event = await db.events.find_one({"id": event_id}, {"_id": 0})
    if not event:
        raise HTTPException(status_code=404, detail="Event not found")
    
    checklists = event.get("checklists", {})
    
    for phase in checklists:
        checklists[phase] = [item for item in checklists[phase] if item["id"] != item_id]
    
    await db.events.update_one({"id": event_id}, {"$set": {"checklists": checklists}})
    
    return {"message": "Checklist item deleted"}

# PDF Report endpoint
@router.get("/{event_id}/report/pdf")
async def generate_event_report(event_id: str, current_user: dict = Depends(get_current_user)):
    # Get event data
    event = await db.events.find_one({"id": event_id}, {"_id": 0})
    if not event:
        raise HTTPException(status_code=404, detail="Event not found")
    
    # Get staff assigned
    staff_list = await db.staff.find({"current_event": event_id}, {"_id": 0}).to_list(1000)
    
    # Get inventory movements for this event
    movements = await db.movements.find({"event_id": event_id}, {"_id": 0}).to_list(1000)
    
    # Get attendance data
    attendance_list = await db.attendance.find({"event_id": event_id}, {"_id": 0}).to_list(1000)
    
    # Create PDF in memory
    buffer = io.BytesIO()
    doc = SimpleDocTemplate(buffer, pagesize=A4, rightMargin=30, leftMargin=30, topMargin=30, bottomMargin=18)
    
    # Container for elements
    elements = []
    
    # Styles
    styles = getSampleStyleSheet()
    title_style = ParagraphStyle(
        'CustomTitle',
        parent=styles['Heading1'],
        fontSize=24,
        textColor=colors.HexColor('#1A4D2E'),
        spaceAfter=30,
        alignment=TA_CENTER
    )
    
    heading_style = ParagraphStyle(
        'CustomHeading',
        parent=styles['Heading2'],
        fontSize=16,
        textColor=colors.HexColor('#1A4D2E'),
        spaceAfter=12
    )
    
    # Title
    elements.append(Paragraph(f"Reporte de Evento: {event['name']}", title_style))
    elements.append(Spacer(1, 0.2*inch))
    
    # Event Information
    elements.append(Paragraph("Información del Evento", heading_style))
    
    event_data = [
        ['Cliente:', event['client']],
        ['Ubicación:', event['location']],
        ['Fechas:', f"{event['start_date']} - {event['end_date']}"],
        ['Aforo Estimado:', f"{event['estimated_attendance']:,} personas"],
        ['Presupuesto:', f"${event['budget']:,.0f}"],
        ['Estado:', event['status'].upper()]
    ]
    
    event_table = Table(event_data, colWidths=[2*inch, 4*inch])
    event_table.setStyle(TableStyle([
        ('BACKGROUND', (0, 0), (0, -1), colors.HexColor('#F5F5F0')),
        ('TEXTCOLOR', (0, 0), (-1, -1), colors.HexColor('#1F2937')),
        ('ALIGN', (0, 0), (-1, -1), 'LEFT'),
        ('FONTNAME', (0, 0), (0, -1), 'Helvetica-Bold'),
        ('FONTSIZE', (0, 0), (-1, -1), 10),
        ('BOTTOMPADDING', (0, 0), (-1, -1), 12),
        ('GRID', (0, 0), (-1, -1), 0.5, colors.grey)
    ]))
    
    elements.append(event_table)
    elements.append(Spacer(1, 0.3*inch))
    
    # Personal Stats
    elements.append(Paragraph("Personal Asignado", heading_style))
    elements.append(Paragraph(f"Total de personal: {len(staff_list)}", styles['Normal']))
    elements.append(Spacer(1, 0.1*inch))
    
    if staff_list:
        staff_by_role = {}
        for person in staff_list:
            role = person.get('operative_role', 'sin_rol')
            staff_by_role[role] = staff_by_role.get(role, 0) + 1
        
        role_data = [['Rol', 'Cantidad']]
        for role, count in staff_by_role.items():
            role_data.append([role.replace('_', ' ').title(), str(count)])
        
        staff_table = Table(role_data, colWidths=[3*inch, 2*inch])
        staff_table.setStyle(TableStyle([
            ('BACKGROUND', (0, 0), (-1, 0), colors.HexColor('#1A4D2E')),
            ('TEXTCOLOR', (0, 0), (-1, 0), colors.whitesmoke),
            ('ALIGN', (0, 0), (-1, -1), 'LEFT'),
            ('FONTNAME', (0, 0), (-1, 0), 'Helvetica-Bold'),
            ('FONTSIZE', (0, 0), (-1, -1), 10),
            ('BOTTOMPADDING', (0, 0), (-1, -1), 8),
            ('GRID', (0, 0), (-1, -1), 0.5, colors.grey)
        ]))
        
        elements.append(staff_table)
    
    elements.append(Spacer(1, 0.3*inch))
    
    # Attendance Summary
    if attendance_list:
        elements.append(Paragraph("Resumen de Asistencia", heading_style))
        
        attendance_by_status = {}
        for att in attendance_list:
            status = att.get('status', 'unknown')
            attendance_by_status[status] = attendance_by_status.get(status, 0) + 1
        
        att_data = [['Estado', 'Cantidad']]
        for status, count in attendance_by_status.items():
            att_data.append([status.title(), str(count)])
        
        att_table = Table(att_data, colWidths=[3*inch, 2*inch])
        att_table.setStyle(TableStyle([
            ('BACKGROUND', (0, 0), (-1, 0), colors.HexColor('#1A4D2E')),
            ('TEXTCOLOR', (0, 0), (-1, 0), colors.whitesmoke),
            ('ALIGN', (0, 0), (-1, -1), 'LEFT'),
            ('FONTNAME', (0, 0), (-1, 0), 'Helvetica-Bold'),
            ('FONTSIZE', (0, 0), (-1, -1), 10),
            ('BOTTOMPADDING', (0, 0), (-1, -1), 8),
            ('GRID', (0, 0), (-1, -1), 0.5, colors.grey)
        ]))
        
        elements.append(att_table)
        elements.append(Spacer(1, 0.3*inch))
    
    # Checklist Status
    checklists = event.get('checklists', {})
    if checklists:
        elements.append(Paragraph("Estado de Checklists", heading_style))
        
        for phase, items in checklists.items():
            if items:
                completed = sum(1 for item in items if item.get('completed', False))
                total = len(items)
                elements.append(Paragraph(
                    f"{phase.replace('_', ' ').title()}: {completed}/{total} completados",
                    styles['Normal']
                ))
        
        elements.append(Spacer(1, 0.3*inch))
    
    # Footer
    elements.append(Spacer(1, 0.5*inch))
    elements.append(Paragraph(
        f"Reporte generado el {datetime.now().strftime('%d/%m/%Y %H:%M')}",
        ParagraphStyle('Footer', parent=styles['Normal'], fontSize=8, textColor=colors.grey, alignment=TA_CENTER)
    ))
    elements.append(Paragraph(
        "LUUP - Gestión Operativa de Eventos",
        ParagraphStyle('Footer2', parent=styles['Normal'], fontSize=8, textColor=colors.HexColor('#1A4D2E'), alignment=TA_CENTER)
    ))
    
    # Build PDF
    doc.build(elements)
    
    buffer.seek(0)
    return StreamingResponse(
        buffer,
        media_type="application/pdf",
        headers={"Content-Disposition": f"attachment; filename=evento_{event['name'].replace(' ', '_')}.pdf"}
    )
