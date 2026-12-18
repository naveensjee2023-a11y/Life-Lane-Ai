from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from ..constants import ROLE_ADMIN, ROLE_HOSPITAL_ADMIN
from ..database import get_db
from ..deps import ensure_hospital_access, get_current_user, require_roles
from ..models import EmergencyTrip, Hospital, HospitalResource, HospitalStaff, StaffAvailability, User
from ..schemas import (
    HospitalProfileUpdateRequest,
    ResourceUpdateRequest,
    StaffAvailabilityRequest,
    StaffCreateRequest,
)
from ..security import hash_password
from ..serializers import hospital_public, resource_public, staff_public
from ..services.notifications import audit, create_notification

router = APIRouter(tags=["Hospitals & staff"])


@router.get("/hospitals")
def list_hospitals(
    db: Session = Depends(get_db),
    _user: User = Depends(get_current_user),
):
    hospitals = db.query(Hospital).filter(Hospital.is_active.is_(True)).order_by(Hospital.name).all()
    return [hospital_public(hospital) for hospital in hospitals]


@router.get("/hospitals/{hospital_id}")
def get_hospital(
    hospital_id: int,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    hospital = db.get(Hospital, hospital_id)
    if hospital is None:
        raise HTTPException(status_code=404, detail="Hospital not found")
    include_staff = user.role == ROLE_ADMIN or user.hospital_id == hospital_id
    return hospital_public(hospital, include_staff=include_staff)


@router.patch("/hospitals/{hospital_id}")
def update_hospital(
    hospital_id: int,
    payload: HospitalProfileUpdateRequest,
    db: Session = Depends(get_db),
    user: User = Depends(require_roles(ROLE_HOSPITAL_ADMIN, ROLE_ADMIN)),
):
    ensure_hospital_access(user, hospital_id)
    hospital = db.get(Hospital, hospital_id)
    if hospital is None:
        raise HTTPException(status_code=404, detail="Hospital not found")
    for key, value in payload.model_dump(exclude_unset=True).items():
        setattr(hospital, key, value)
    audit(db, user, "hospital.profile_updated", "hospital", hospital.id, payload.model_dump(exclude_unset=True))
    db.commit()
    db.refresh(hospital)
    return hospital_public(hospital, include_staff=True)


@router.get("/hospitals/{hospital_id}/resources")
def get_resources(
    hospital_id: int,
    db: Session = Depends(get_db),
    _user: User = Depends(get_current_user),
):
    resource = db.query(HospitalResource).filter(HospitalResource.hospital_id == hospital_id).first()
    if resource is None:
        raise HTTPException(status_code=404, detail="Hospital resources not found")
    return resource_public(resource)


@router.patch("/hospitals/{hospital_id}/resources")
def update_resources(
    hospital_id: int,
    payload: ResourceUpdateRequest,
    db: Session = Depends(get_db),
    user: User = Depends(require_roles(ROLE_HOSPITAL_ADMIN, ROLE_ADMIN)),
):
    ensure_hospital_access(user, hospital_id)
    resource = db.query(HospitalResource).filter(HospitalResource.hospital_id == hospital_id).first()
    if resource is None:
        raise HTTPException(status_code=404, detail="Hospital resources not found")
    updates = payload.model_dump(exclude_unset=True)
    for key, value in updates.items():
        setattr(resource, key, value)
    for total_key, available_key in (
        ("icu_total", "icu_available"),
        ("er_total", "er_available"),
        ("ventilator_total", "ventilator_available"),
    ):
        if getattr(resource, available_key) > getattr(resource, total_key):
            raise HTTPException(status_code=422, detail=f"{available_key} cannot exceed {total_key}")
    audit(db, user, "hospital.resources_updated", "hospital", hospital_id, updates)
    from ..services.trips import calculate_readiness

    active_trips = db.query(EmergencyTrip).filter_by(hospital_id=hospital_id, status="active").all()
    for trip in active_trips:
        calculate_readiness(trip)
    db.commit()
    return resource_public(resource)


@router.get("/hospitals/{hospital_id}/staff")
def list_staff(
    hospital_id: int,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    if user.role != ROLE_ADMIN:
        ensure_hospital_access(user, hospital_id)
    staff = (
        db.query(HospitalStaff)
        .filter(HospitalStaff.hospital_id == hospital_id)
        .order_by(HospitalStaff.staff_role, HospitalStaff.department)
        .all()
    )
    return [staff_public(member) for member in staff]


@router.post("/hospitals/{hospital_id}/staff", status_code=status.HTTP_201_CREATED)
def create_staff(
    hospital_id: int,
    payload: StaffCreateRequest,
    db: Session = Depends(get_db),
    user: User = Depends(require_roles(ROLE_HOSPITAL_ADMIN, ROLE_ADMIN)),
):
    ensure_hospital_access(user, hospital_id)
    hospital = db.get(Hospital, hospital_id)
    if hospital is None:
        raise HTTPException(status_code=404, detail="Hospital not found")
    if db.query(User).filter(User.email == payload.email.lower().strip()).first():
        raise HTTPException(status_code=409, detail="A user with this email already exists")
    new_user = User(
        email=payload.email.lower().strip(),
        password_hash=hash_password(payload.password),
        full_name=payload.full_name,
        role=payload.role,
        phone=payload.phone,
        hospital_id=hospital_id,
    )
    db.add(new_user)
    db.flush()
    member = HospitalStaff(
        user_id=new_user.id,
        hospital_id=hospital_id,
        staff_role=payload.role,
        department=payload.department,
        specialization=payload.specialization,
        is_available=True,
    )
    db.add(member)
    db.flush()
    db.add(StaffAvailability(staff_id=member.id, status="available"))
    create_notification(
        db,
        title="Staff account created",
        message=f"{new_user.full_name} was added as {payload.role} for {hospital.name}.",
        severity="info",
        user_id=new_user.id,
        hospital_id=hospital_id,
    )
    audit(db, user, "staff.created", "hospital_staff", member.id, {"role": payload.role})
    db.commit()
    db.refresh(member)
    return staff_public(member)


@router.patch("/staff/{staff_id}/availability")
def update_staff_availability(
    staff_id: int,
    payload: StaffAvailabilityRequest,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    member = db.get(HospitalStaff, staff_id)
    if member is None:
        raise HTTPException(status_code=404, detail="Staff member not found")
    if user.role not in (ROLE_ADMIN, ROLE_HOSPITAL_ADMIN) and member.user_id != user.id:
        raise HTTPException(status_code=403, detail="You can only update your own availability")
    if user.role == ROLE_HOSPITAL_ADMIN:
        ensure_hospital_access(user, member.hospital_id)
    member.is_available = payload.status == "available"
    if member.availability is None:
        member.availability = StaffAvailability(staff_id=member.id, status=payload.status, note=payload.note)
    else:
        member.availability.status = payload.status
        member.availability.note = payload.note
    audit(db, user, "staff.availability_updated", "hospital_staff", member.id, {"status": payload.status})
    db.commit()
    db.refresh(member)
    return staff_public(member)
