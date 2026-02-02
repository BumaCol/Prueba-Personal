from fastapi import APIRouter, HTTPException, Depends, UploadFile, File
from typing import List
from models.staff import (
    Staff, StaffCreate, StaffUpdate, 
    Shift, ShiftCreate, ShiftAssignment,
    Attendance, AttendanceCreate
)
from middleware.auth_middleware import get_current_user
from database import get_db
from datetime import datetime, timezone
import io
import csv
import base64
import uuid
from fastapi.responses import StreamingResponse

router = APIRouter()
db = get_db()

# =====================================================
# SHIFT ENDPOINTS (MUST BE BEFORE /{staff_id} routes)
# =====================================================
@router.post("/shifts", response_model=Shift)
async def create_shift(shift_data: ShiftCreate, current_user: dict = Depends(get_current_user)):
    shift = Shift(**shift_data.model_dump())
    shift_dict = shift.model_dump()
    shift_dict["created_at"] = shift_dict["created_at"].isoformat()
    
    await db.shifts.insert_one(shift_dict)
    return shift

@router.get("/shifts", response_model=List[Shift])
async def get_shifts(event_id: str = None, date: str = None, current_user: dict = Depends(get_current_user)):
    query = {}
    if event_id:
        query["event_id"] = event_id
    if date:
        query["date"] = date
    
    shifts = await db.shifts.find(query, {"_id": 0}).to_list(1000)
    
    for shift in shifts:
        if isinstance(shift.get("created_at"), str):
            shift["created_at"] = datetime.fromisoformat(shift["created_at"])
    
    return shifts

@router.post("/shifts/assign")
async def assign_staff_to_shift(assignment: ShiftAssignment, current_user: dict = Depends(get_current_user)):
    shift = await db.shifts.find_one({"id": assignment.shift_id}, {"_id": 0})
    if not shift:
        raise HTTPException(status_code=404, detail="Shift not found")
    
    staff = await db.staff.find_one({"id": assignment.staff_id}, {"_id": 0})
    if not staff:
        raise HTTPException(status_code=404, detail="Staff not found")
    
    assigned_staff = shift.get("assigned_staff", [])
    
    # Check if already assigned
    if any(s.get("staff_id") == assignment.staff_id for s in assigned_staff):
        raise HTTPException(status_code=400, detail="Staff already assigned to this shift")
    
    if len(assigned_staff) >= shift["capacity"]:
        raise HTTPException(status_code=400, detail="Shift is at full capacity")
    
    assigned_staff.append({
        "staff_id": assignment.staff_id,
        "staff_name": staff["full_name"],
        "assigned_at": datetime.now(timezone.utc).isoformat()
    })
    
    await db.shifts.update_one({"id": assignment.shift_id}, {"$set": {"assigned_staff": assigned_staff}})
    
    return {"message": "Staff assigned successfully", "assigned_count": len(assigned_staff), "capacity": shift["capacity"]}

@router.delete("/shifts/{shift_id}/unassign/{staff_id}")
async def unassign_staff_from_shift(shift_id: str, staff_id: str, current_user: dict = Depends(get_current_user)):
    shift = await db.shifts.find_one({"id": shift_id}, {"_id": 0})
    if not shift:
        raise HTTPException(status_code=404, detail="Shift not found")
    
    assigned_staff = shift.get("assigned_staff", [])
    assigned_staff = [s for s in assigned_staff if s.get("staff_id") != staff_id]
    
    await db.shifts.update_one({"id": shift_id}, {"$set": {"assigned_staff": assigned_staff}})
    
    return {"message": "Staff unassigned successfully"}

@router.delete("/shifts/{shift_id}")
async def delete_shift(shift_id: str, current_user: dict = Depends(get_current_user)):
    result = await db.shifts.delete_one({"id": shift_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Shift not found")
    return {"message": "Shift deleted successfully"}

# =====================================================
# ATTENDANCE ENDPOINTS (MUST BE BEFORE /{staff_id} routes)
# =====================================================
@router.post("/attendance", response_model=Attendance)
async def mark_attendance(attendance_data: AttendanceCreate, current_user: dict = Depends(get_current_user)):
    # Check if already marked for this date
    existing = await db.attendance.find_one({
        "event_id": attendance_data.event_id,
        "staff_id": attendance_data.staff_id,
        "date": attendance_data.date
    }, {"_id": 0})
    
    if existing:
        # Update existing
        await db.attendance.update_one(
            {"id": existing["id"]},
            {"$set": {"status": attendance_data.status, "notes": attendance_data.notes}}
        )
        existing["status"] = attendance_data.status
        existing["notes"] = attendance_data.notes
        if isinstance(existing.get("created_at"), str):
            existing["created_at"] = datetime.fromisoformat(existing["created_at"])
        return existing
    
    attendance = Attendance(**attendance_data.model_dump(), created_by=current_user["user_id"])
    attendance_dict = attendance.model_dump()
    attendance_dict["created_at"] = attendance_dict["created_at"].isoformat()
    
    await db.attendance.insert_one(attendance_dict)
    return attendance

@router.get("/attendance/{event_id}")
async def get_attendance(event_id: str, date: str = None, current_user: dict = Depends(get_current_user)):
    query = {"event_id": event_id}
    if date:
        query["date"] = date
    
    attendance_list = await db.attendance.find(query, {"_id": 0}).to_list(1000)
    
    for attendance in attendance_list:
        if isinstance(attendance.get("created_at"), str):
            attendance["created_at"] = datetime.fromisoformat(attendance["created_at"])
    
    return attendance_list

# =====================================================
# EXPORT ENDPOINTS (MUST BE BEFORE /{staff_id} routes)
# =====================================================
@router.get("/export/excel")
async def export_staff_excel(event_id: str = None, current_user: dict = Depends(get_current_user)):
    query = {}
    if event_id:
        query["current_event"] = event_id
    
    staff_list = await db.staff.find(query, {"_id": 0}).to_list(1000)
    
    # Create CSV in memory
    output = io.StringIO()
    writer = csv.writer(output)
    
    # Header
    writer.writerow([
        'Nombre Completo', 'Tipo Doc', 'Número Doc', 'Género', 'Fecha Nacimiento',
        'Teléfono', 'Email', 'Banco', 'Número Cuenta', 'Contacto Emergencia',
        'Teléfono Emergencia', 'Tipo Sangre', 'Enfermedad', 'Medicamento',
        'Dirección', 'Experiencia', 'Ocupación', 'Talla', 'Rol Operativo', 'Estado'
    ])
    
    # Data rows
    for person in staff_list:
        writer.writerow([
            person.get('full_name', ''),
            person.get('document_type', ''),
            person.get('document_number', ''),
            person.get('gender', ''),
            person.get('birth_date', ''),
            person.get('phone', ''),
            person.get('email', ''),
            person.get('bank_name', ''),
            person.get('account_number', ''),
            person.get('emergency_contact_name', ''),
            person.get('emergency_contact_phone', ''),
            person.get('blood_type', ''),
            person.get('illness_description', '') if person.get('has_illness') else 'No',
            person.get('medication_description', '') if person.get('takes_medication') else 'No',
            person.get('address', ''),
            person.get('experience_description', '') if person.get('has_experience') else 'No',
            person.get('current_occupation', ''),
            person.get('uniform_size', ''),
            person.get('operative_role', ''),
            person.get('status', '')
        ])
    
    output.seek(0)
    return StreamingResponse(
        iter([output.getvalue()]),
        media_type="text/csv",
        headers={"Content-Disposition": "attachment; filename=personal_luup.csv"}
    )

# =====================================================
# STAFF CRUD ENDPOINTS
# =====================================================
@router.post("/", response_model=Staff)
async def create_staff(staff_data: StaffCreate, current_user: dict = Depends(get_current_user)):
    # Check if document number exists
    existing = await db.staff.find_one({"document_number": staff_data.document_number}, {"_id": 0})
    if existing:
        raise HTTPException(status_code=400, detail="Document number already registered")
    
    staff = Staff(**staff_data.model_dump())
    staff_dict = staff.model_dump()
    staff_dict["created_at"] = staff_dict["created_at"].isoformat()
    staff_dict["updated_at"] = staff_dict["updated_at"].isoformat()
    
    await db.staff.insert_one(staff_dict)
    return staff

@router.get("/", response_model=List[Staff])
async def get_staff(event_id: str = None, current_user: dict = Depends(get_current_user)):
    query = {}
    if event_id:
        query["current_event"] = event_id
    
    staff_list = await db.staff.find(query, {"_id": 0}).to_list(1000)
    
    for staff in staff_list:
        if isinstance(staff.get("created_at"), str):
            staff["created_at"] = datetime.fromisoformat(staff["created_at"])
        if isinstance(staff.get("updated_at"), str):
            staff["updated_at"] = datetime.fromisoformat(staff["updated_at"])
    
    return staff_list

# =====================================================
# STAFF BY ID ENDPOINTS (MUST BE LAST - dynamic routes)
# =====================================================
@router.get("/{staff_id}", response_model=Staff)
async def get_staff_by_id(staff_id: str, current_user: dict = Depends(get_current_user)):
    staff = await db.staff.find_one({"id": staff_id}, {"_id": 0})
    if not staff:
        raise HTTPException(status_code=404, detail="Staff not found")
    
    if isinstance(staff.get("created_at"), str):
        staff["created_at"] = datetime.fromisoformat(staff["created_at"])
    if isinstance(staff.get("updated_at"), str):
        staff["updated_at"] = datetime.fromisoformat(staff["updated_at"])
    
    return staff

@router.put("/{staff_id}", response_model=Staff)
async def update_staff(staff_id: str, staff_data: StaffUpdate, current_user: dict = Depends(get_current_user)):
    staff = await db.staff.find_one({"id": staff_id}, {"_id": 0})
    if not staff:
        raise HTTPException(status_code=404, detail="Staff not found")
    
    # Include all fields from the update, even if they're None, False, or empty strings
    update_data = staff_data.model_dump(exclude_unset=True)
    update_data["updated_at"] = datetime.now(timezone.utc).isoformat()
    
    if update_data:
        await db.staff.update_one({"id": staff_id}, {"$set": update_data})
        staff.update(update_data)
    
    # Convert datetime strings back to datetime objects for response model
    if isinstance(staff.get("created_at"), str):
        staff["created_at"] = datetime.fromisoformat(staff["created_at"])
    if isinstance(staff.get("updated_at"), str):
        staff["updated_at"] = datetime.fromisoformat(staff["updated_at"])
    
    return staff

@router.delete("/{staff_id}")
async def delete_staff(staff_id: str, current_user: dict = Depends(get_current_user)):
    result = await db.staff.delete_one({"id": staff_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Staff not found")
    return {"message": "Staff deleted successfully"}

# Document upload endpoint
@router.post("/{staff_id}/documents")
async def upload_staff_document(
    staff_id: str,
    file: UploadFile = File(...),
    document_type: str = "other",
    current_user: dict = Depends(get_current_user)
):
    staff = await db.staff.find_one({"id": staff_id}, {"_id": 0})
    if not staff:
        raise HTTPException(status_code=404, detail="Staff not found")
    
    # Validate file size (max 5MB)
    content = await file.read()
    if len(content) > 5 * 1024 * 1024:
        raise HTTPException(status_code=400, detail="File size exceeds 5MB")
    
    # Convert to base64 for storage
    base64_content = base64.b64encode(content).decode('utf-8')
    
    # Create document record
    document = {
        "id": str(uuid.uuid4()),
        "filename": file.filename,
        "content_type": file.content_type,
        "document_type": document_type,
        "data": base64_content,
        "uploaded_at": datetime.now(timezone.utc).isoformat(),
        "uploaded_by": current_user["user_id"]
    }
    
    # Add to staff documents array
    documents = staff.get("documents", [])
    documents.append(document)
    
    await db.staff.update_one({"id": staff_id}, {"$set": {"documents": documents}})
    
    return {
        "message": "Document uploaded successfully",
        "document": {
            "id": document["id"],
            "filename": document["filename"],
            "content_type": document["content_type"],
            "document_type": document["document_type"],
            "uploaded_at": document["uploaded_at"]
        }
    }

@router.get("/{staff_id}/documents/{document_id}")
async def get_staff_document(
    staff_id: str,
    document_id: str,
    current_user: dict = Depends(get_current_user)
):
    staff = await db.staff.find_one({"id": staff_id}, {"_id": 0})
    if not staff:
        raise HTTPException(status_code=404, detail="Staff not found")
    
    documents = staff.get("documents", [])
    document = next((doc for doc in documents if doc["id"] == document_id), None)
    
    if not document:
        raise HTTPException(status_code=404, detail="Document not found")
    
    # Decode base64 content
    content = base64.b64decode(document["data"])
    
    return StreamingResponse(
        io.BytesIO(content),
        media_type=document["content_type"],
        headers={"Content-Disposition": f'attachment; filename="{document["filename"]}"'}
    )

@router.delete("/{staff_id}/documents/{document_id}")
async def delete_staff_document(
    staff_id: str,
    document_id: str,
    current_user: dict = Depends(get_current_user)
):
    staff = await db.staff.find_one({"id": staff_id}, {"_id": 0})
    if not staff:
        raise HTTPException(status_code=404, detail="Staff not found")
    
    documents = staff.get("documents", [])
    documents = [doc for doc in documents if doc["id"] != document_id]
    
    await db.staff.update_one({"id": staff_id}, {"$set": {"documents": documents}})
    
    return {"message": "Document deleted successfully"}
