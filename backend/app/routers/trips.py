from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from ..constants import (
    PREP_READY,
    ROLE_ADMIN,
    ROLE_DRIVER,
    ROLE_DOCTOR,
    ROLE_HOSPITAL_ADMIN,
    ROLE_NURSE,
    ROLE_TRAFFIC,
)
from ..database import get_db
from ..deps import ensure_trip_access, get_current_user, require_roles
from ..models import (
    Ambulance,
    EmergencyTrip,
    Hospital,
    HospitalStaff,
    PatientHandover,
    User,
)
from ..schemas import (
    AssignStaffRequest,
    DoctorResponseRequest,
    HandoverRequest,
    PrepUpdateRequest,
    SimulateMoveRequest,
    StartTripRequest,
)
from ..serializers import trip_detail, trip_summary
from ..services.notifications import audit, create_notification, notify_roles
from ..services.trips import (
    calculate_readiness,
    create_emergency_trip,
    update_trip_progress,
)
from ..ws import manager

router = APIRouter(prefix="/trips", tags=["Emergency trips"])


def _get_trip(db: Session, trip_id: int) -> EmergencyTrip:
    trip = db.get(EmergencyTrip, trip_id)
    if trip is None:
        raise HTTPException(status_code=404, detail="Emergency trip not found")
    return trip


def _can_see_patient(user: User) -> bool:
    return user.role != ROLE_TRAFFIC


@router.post("", status_code=status.HTTP_201_CREATED)
async def start_trip(
    payload: StartTripRequest,
    db: Session = Depends(get_db),
    user: User = Depends(require_roles(ROLE_DRIVER)),
):
    ambulance = db.query(Ambulance).filter(Ambulance.driver_id == user.id).first()
    if ambulance is None:
        raise HTTPException(status_code=409, detail="Register an ambulance before starting an emergency")
    existing = (
        db.query(EmergencyTrip)
        .filter(EmergencyTrip.ambulance_id == ambulance.id, EmergencyTrip.status == "active")
        .first()
    )
    if existing:
        raise HTTPException(status_code=409, detail="This ambulance already has an active emergency trip")
    hospital = db.get(Hospital, payload.hospital_id)
    if hospital is None or not hospital.is_active:
        raise HTTPException(status_code=404, detail="Destination hospital not found")
    trip = create_emergency_trip(
        db,
        ambulance=ambulance,
        hospital=hospital,
        severity=payload.severity,
        patient_data=payload.patient.model_dump(),
        clinical_notes=payload.clinical_notes,
    )
    audit(
        db,
        user,
        "trip.started",
        "emergency_trip",
        trip.id,
        {"severity": trip.severity, "hospital_id": trip.hospital_id, "eta_minutes": trip.eta_minutes},
    )
    db.commit()
    db.refresh(trip)
    detail = trip_detail(trip, include_patient=True)
    await manager.broadcast(
        "trip.started",
        {
            "trip_id": trip.id,
            "trip_code": trip.trip_code,
            "ambulance_id": trip.ambulance_id,
            "hospital_id": trip.hospital_id,
            "severity": trip.severity,
            "eta_minutes": trip.eta_minutes,
            "readiness": trip.readiness,
            "junction_count": len(trip.trip_junctions),
        },
    )
    return detail


@router.get("")
def list_trips(
    status_filter: str | None = Query(default=None, alias="status"),
    limit: int = Query(default=25, ge=1, le=100),
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    query = db.query(EmergencyTrip)
    if user.role == ROLE_DRIVER:
        ambulance_ids = [ambulance.id for ambulance in db.query(Ambulance).filter(Ambulance.driver_id == user.id)]
        query = query.filter(EmergencyTrip.ambulance_id.in_(ambulance_ids or [-1]))
    elif user.role in (ROLE_HOSPITAL_ADMIN, ROLE_DOCTOR, ROLE_NURSE):
        query = query.filter(EmergencyTrip.hospital_id == user.hospital_id)
    elif user.role == ROLE_TRAFFIC:
        pass
    elif user.role != ROLE_ADMIN:
        raise HTTPException(status_code=403, detail="Unsupported role")
    if status_filter:
        query = query.filter(EmergencyTrip.status == status_filter)
    trips = query.order_by(EmergencyTrip.started_at.desc()).limit(limit).all()
    include_patient = _can_see_patient(user)
    return [trip_summary(trip, include_patient=include_patient) for trip in trips]


@router.get("/{trip_id}")
def get_trip(
    trip_id: int,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    trip = _get_trip(db, trip_id)
    ensure_trip_access(user, trip)
    return trip_detail(trip, include_patient=_can_see_patient(user))


@router.post("/{trip_id}/simulate")
async def simulate_movement(
    trip_id: int,
    payload: SimulateMoveRequest,
    db: Session = Depends(get_db),
    user: User = Depends(require_roles(ROLE_DRIVER)),
):
    trip = _get_trip(db, trip_id)
    ensure_trip_access(user, trip)
    if trip.status != "active":
        raise HTTPException(status_code=409, detail="This emergency is no longer active")
    update_trip_progress(db, trip, payload.progress)
    audit(db, user, "trip.gps_updated", "emergency_trip", trip.id, {"source": "simulation"})
    db.commit()
    db.refresh(trip)
    await manager.broadcast(
        "gps.updated",
        {
            "trip_id": trip.id,
            "ambulance_id": trip.ambulance_id,
            "lat": trip.ambulance.lat,
            "lng": trip.ambulance.lng,
            "eta_minutes": trip.eta_minutes,
            "distance_km": trip.distance_km,
        },
    )
    return trip_detail(trip, include_patient=True)


@router.post("/{trip_id}/end")
async def end_trip(
    trip_id: int,
    db: Session = Depends(get_db),
    user: User = Depends(require_roles(ROLE_DRIVER)),
):
    trip = _get_trip(db, trip_id)
    ensure_trip_access(user, trip)
    if trip.status not in ("active", "arrived"):
        raise HTTPException(status_code=409, detail="This emergency is already closed")
    trip.status = "completed"
    trip.completed_at = datetime.now(timezone.utc)
    trip.ambulance.status = "available"
    notify_roles(
        db,
        [ROLE_HOSPITAL_ADMIN],
        title="Emergency trip closed",
        message=f"{trip.ambulance.code} closed emergency {trip.trip_code}.",
        severity="info",
        hospital_id=trip.hospital_id,
        trip_id=trip.id,
    )
    audit(db, user, "trip.closed", "emergency_trip", trip.id)
    db.commit()
    await manager.broadcast("trip.completed", {"trip_id": trip.id, "hospital_id": trip.hospital_id})
    return trip_detail(trip, include_patient=True)


@router.post("/{trip_id}/assign-staff")
async def assign_staff(
    trip_id: int,
    payload: AssignStaffRequest,
    db: Session = Depends(get_db),
    user: User = Depends(require_roles(ROLE_HOSPITAL_ADMIN, ROLE_ADMIN)),
):
    trip = _get_trip(db, trip_id)
    ensure_trip_access(user, trip)
    if trip.status not in ("active", "arrived"):
        raise HTTPException(status_code=409, detail="Staff can only be assigned to an open emergency")
    if payload.doctor_id is None and payload.nurse_id is None:
        raise HTTPException(status_code=422, detail="Select at least one staff member")
    if payload.doctor_id:
        doctor = db.get(HospitalStaff, payload.doctor_id)
        if doctor is None or doctor.staff_role != "doctor":
            raise HTTPException(status_code=404, detail="Doctor not found")
        if doctor.hospital_id != trip.hospital_id:
            raise HTTPException(status_code=403, detail="Doctor belongs to another hospital")
        if not doctor.is_available:
            raise HTTPException(status_code=409, detail="Selected doctor is not available")
        trip.assigned_doctor_id = doctor.id
        trip.doctor_status = "pending"
        trip.doctor_prep_status = "pending"
        create_notification(
            db,
            title="Emergency assignment",
            message=f"You have been assigned to {trip.severity} emergency {trip.trip_code}. ETA {trip.eta_minutes} min.",
            severity="critical" if trip.severity == "critical" else "warning",
            user_id=doctor.user_id,
            hospital_id=trip.hospital_id,
            trip_id=trip.id,
        )
    if payload.nurse_id:
        nurse = db.get(HospitalStaff, payload.nurse_id)
        if nurse is None or nurse.staff_role != "nurse":
            raise HTTPException(status_code=404, detail="Nurse not found")
        if nurse.hospital_id != trip.hospital_id:
            raise HTTPException(status_code=403, detail="Nurse belongs to another hospital")
        if not nurse.is_available:
            raise HTTPException(status_code=409, detail="Selected nurse is not available")
        trip.assigned_nurse_id = nurse.id
        trip.nurse_status = "pending"
        trip.nurse_prep_status = "pending"
        create_notification(
            db,
            title="Emergency preparation assignment",
            message=f"You have been assigned to prepare for {trip.severity} emergency {trip.trip_code}. ETA {trip.eta_minutes} min.",
            severity="warning",
            user_id=nurse.user_id,
            hospital_id=trip.hospital_id,
            trip_id=trip.id,
        )
    calculate_readiness(trip)
    audit(
        db,
        user,
        "trip.staff_assigned",
        "emergency_trip",
        trip.id,
        {"doctor_id": payload.doctor_id, "nurse_id": payload.nurse_id},
    )
    db.commit()
    db.refresh(trip)
    await manager.broadcast(
        "staff.assigned",
        {
            "trip_id": trip.id,
            "hospital_id": trip.hospital_id,
            "readiness": trip.readiness,
            "doctor_status": trip.doctor_status,
            "nurse_status": trip.nurse_status,
        },
    )
    return trip_detail(trip, include_patient=True)


@router.post("/{trip_id}/doctor-response")
async def doctor_response(
    trip_id: int,
    payload: DoctorResponseRequest,
    db: Session = Depends(get_db),
    user: User = Depends(require_roles(ROLE_DOCTOR)),
):
    trip = _get_trip(db, trip_id)
    ensure_trip_access(user, trip)
    if trip.assigned_doctor is None or trip.assigned_doctor.user_id != user.id:
        raise HTTPException(status_code=403, detail="You are not assigned to this emergency")
    if payload.accept:
        trip.doctor_status = "accepted"
        if trip.assigned_doctor.availability:
            trip.assigned_doctor.availability.status = "busy"
        trip.assigned_doctor.is_available = False
    else:
        doctor_name = trip.assigned_doctor.user.full_name
        trip.assigned_doctor_id = None
        trip.doctor_status = "declined"
        trip.doctor_prep_status = "pending"
        notify_roles(
            db,
            [ROLE_HOSPITAL_ADMIN],
            title="Doctor declined assignment",
            message=f"{doctor_name} declined emergency {trip.trip_code}. Reassignment is required.",
            severity="critical",
            hospital_id=trip.hospital_id,
            trip_id=trip.id,
        )
    calculate_readiness(trip)
    audit(db, user, "trip.doctor_response", "emergency_trip", trip.id, {"accepted": payload.accept})
    db.commit()
    db.refresh(trip)
    await manager.broadcast(
        "staff.updated",
        {
            "trip_id": trip.id,
            "hospital_id": trip.hospital_id,
            "doctor_status": trip.doctor_status,
            "readiness": trip.readiness,
        },
    )
    return trip_detail(trip, include_patient=True)


@router.post("/{trip_id}/prep")
async def update_preparation(
    trip_id: int,
    payload: PrepUpdateRequest,
    db: Session = Depends(get_db),
    user: User = Depends(require_roles(ROLE_DOCTOR, ROLE_NURSE)),
):
    trip = _get_trip(db, trip_id)
    ensure_trip_access(user, trip)
    if user.role == ROLE_DOCTOR:
        if trip.assigned_doctor is None or trip.assigned_doctor.user_id != user.id:
            raise HTTPException(status_code=403, detail="You are not the assigned doctor")
        trip.doctor_prep_status = payload.status
        if payload.status == PREP_READY:
            trip.doctor_status = "accepted"
    else:
        if trip.assigned_nurse is None or trip.assigned_nurse.user_id != user.id:
            raise HTTPException(status_code=403, detail="You are not the assigned nurse")
        trip.nurse_prep_status = payload.status
        if payload.status == PREP_READY:
            trip.nurse_status = "accepted"
    calculate_readiness(trip)
    audit(db, user, "trip.preparation_updated", "emergency_trip", trip.id, {"status": payload.status})
    db.commit()
    db.refresh(trip)
    await manager.broadcast(
        "preparation.updated",
        {
            "trip_id": trip.id,
            "hospital_id": trip.hospital_id,
            "doctor_prep_status": trip.doctor_prep_status,
            "nurse_prep_status": trip.nurse_prep_status,
            "readiness": trip.readiness,
        },
    )
    return trip_detail(trip, include_patient=True)


@router.post("/{trip_id}/arrive")
async def confirm_arrival(
    trip_id: int,
    db: Session = Depends(get_db),
    user: User = Depends(require_roles(ROLE_DRIVER, ROLE_DOCTOR, ROLE_NURSE, ROLE_HOSPITAL_ADMIN)),
):
    trip = _get_trip(db, trip_id)
    ensure_trip_access(user, trip)
    if trip.status not in ("active", "arrived"):
        raise HTTPException(status_code=409, detail="This emergency is already closed")
    trip.status = "arrived"
    trip.arrived_at = datetime.now(timezone.utc)
    trip.ambulance.status = "at_hospital"
    notify_roles(
        db,
        [ROLE_HOSPITAL_ADMIN],
        title="Ambulance arrived",
        message=f"{trip.ambulance.code} has arrived at {trip.hospital.name}. Confirm patient handover.",
        severity="critical",
        hospital_id=trip.hospital_id,
        trip_id=trip.id,
    )
    audit(db, user, "trip.arrived", "emergency_trip", trip.id)
    db.commit()
    await manager.broadcast("trip.arrived", {"trip_id": trip.id, "hospital_id": trip.hospital_id})
    return trip_detail(trip, include_patient=True)


@router.post("/{trip_id}/handover")
async def confirm_handover(
    trip_id: int,
    payload: HandoverRequest,
    db: Session = Depends(get_db),
    user: User = Depends(require_roles(ROLE_DOCTOR, ROLE_HOSPITAL_ADMIN)),
):
    trip = _get_trip(db, trip_id)
    ensure_trip_access(user, trip)
    if trip.handover:
        raise HTTPException(status_code=409, detail="Patient handover has already been confirmed")
    if trip.status not in ("active", "arrived"):
        raise HTTPException(status_code=409, detail="This emergency is not open")
    now = datetime.now(timezone.utc)
    if trip.status == "active":
        trip.status = "arrived"
        trip.arrived_at = now
    trip.status = "completed"
    trip.completed_at = now
    trip.readiness = 100
    trip.ambulance.status = "available"
    for member in (trip.assigned_doctor, trip.assigned_nurse):
        if member:
            member.is_available = True
            if member.availability:
                member.availability.status = "available"
    handover = PatientHandover(
        trip_id=trip.id,
        hospital_id=trip.hospital_id,
        confirmed_by_id=user.id,
        notes=payload.notes,
    )
    db.add(handover)
    if trip.ambulance.driver_id:
        create_notification(
            db,
            title="Patient handover confirmed",
            message=f"{trip.hospital.name} confirmed handover for emergency {trip.trip_code}.",
            severity="info",
            user_id=trip.ambulance.driver_id,
            trip_id=trip.id,
        )
    notify_roles(
        db,
        [ROLE_TRAFFIC],
        title="Emergency corridor closed",
        message=f"Emergency {trip.trip_code} completed at {trip.hospital.name}. Corridor can be released.",
        severity="info",
        trip_id=trip.id,
    )
    audit(db, user, "trip.handover_confirmed", "emergency_trip", trip.id)
    db.commit()
    await manager.broadcast(
        "trip.completed",
        {"trip_id": trip.id, "hospital_id": trip.hospital_id, "readiness": 100},
    )
    db.refresh(trip)
    return trip_detail(trip, include_patient=True)
