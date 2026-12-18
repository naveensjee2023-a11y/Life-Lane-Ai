from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from ..constants import ROLE_ADMIN, ROLE_DRIVER, ROLE_TRAFFIC
from ..database import get_db
from ..deps import get_current_user, require_roles
from ..models import Ambulance, EmergencyTrip, GpsLocation, Hospital, User
from ..schemas import AmbulanceCreateRequest, LocationUpdateRequest
from ..serializers import ambulance_public
from ..services.notifications import audit
from ..services.trips import refresh_trip_eta
from ..ws import manager

router = APIRouter(tags=["Ambulances"])


@router.get("/ambulances")
def list_ambulances(
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    if user.role == ROLE_DRIVER:
        ambulances = db.query(Ambulance).filter(Ambulance.driver_id == user.id).all()
    elif user.role in (ROLE_ADMIN, ROLE_TRAFFIC):
        ambulances = db.query(Ambulance).order_by(Ambulance.code).all()
    else:
        ambulances = db.query(Ambulance).filter(Ambulance.base_hospital_id == user.hospital_id).all()
    return [ambulance_public(ambulance) for ambulance in ambulances]


@router.post("/ambulances", status_code=status.HTTP_201_CREATED)
def register_ambulance(
    payload: AmbulanceCreateRequest,
    db: Session = Depends(get_db),
    user: User = Depends(require_roles(ROLE_DRIVER)),
):
    existing = db.query(Ambulance).filter(Ambulance.driver_id == user.id).first()
    if existing:
        raise HTTPException(status_code=409, detail="You already have a registered ambulance")
    if db.query(Ambulance).filter(Ambulance.vehicle_number == payload.vehicle_number).first():
        raise HTTPException(status_code=409, detail="This vehicle number is already registered")
    if payload.base_hospital_id and db.get(Hospital, payload.base_hospital_id) is None:
        raise HTTPException(status_code=404, detail="Base hospital not found")
    count = db.query(Ambulance).count() + 101
    ambulance = Ambulance(
        code=payload.code or f"AMB-{count}",
        vehicle_number=payload.vehicle_number,
        driver_id=user.id,
        base_hospital_id=payload.base_hospital_id,
        lat=payload.lat,
        lng=payload.lng,
        status="available",
    )
    db.add(ambulance)
    audit(db, user, "ambulance.registered", "ambulance", None, {"vehicle_number": payload.vehicle_number})
    db.commit()
    db.refresh(ambulance)
    return ambulance_public(ambulance)


@router.get("/ambulances/{ambulance_id}")
def get_ambulance(
    ambulance_id: int,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    ambulance = db.get(Ambulance, ambulance_id)
    if ambulance is None:
        raise HTTPException(status_code=404, detail="Ambulance not found")
    if user.role == ROLE_DRIVER and ambulance.driver_id != user.id:
        raise HTTPException(status_code=403, detail="You cannot view another driver's ambulance")
    return ambulance_public(ambulance)


@router.patch("/ambulances/{ambulance_id}/location")
async def update_location(
    ambulance_id: int,
    payload: LocationUpdateRequest,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    ambulance = db.get(Ambulance, ambulance_id)
    if ambulance is None:
        raise HTTPException(status_code=404, detail="Ambulance not found")
    if user.role == ROLE_DRIVER and ambulance.driver_id != user.id:
        raise HTTPException(status_code=403, detail="You can only update your own ambulance")
    if user.role not in (ROLE_DRIVER, ROLE_ADMIN):
        raise HTTPException(status_code=403, detail="Only the assigned driver can share GPS")
    ambulance.lat = payload.lat
    ambulance.lng = payload.lng
    ambulance.updated_at = datetime.now(timezone.utc)
    trip = (
        db.query(EmergencyTrip)
        .filter(EmergencyTrip.ambulance_id == ambulance.id, EmergencyTrip.status == "active")
        .order_by(EmergencyTrip.started_at.desc())
        .first()
    )
    if trip:
        db.add(
            GpsLocation(
                trip_id=trip.id,
                lat=payload.lat,
                lng=payload.lng,
                speed_kmph=payload.speed_kmph,
            )
        )
        refresh_trip_eta(db, trip)
        db.commit()
        await manager.broadcast(
            "gps.updated",
            {
                "trip_id": trip.id,
                "ambulance_id": ambulance.id,
                "lat": payload.lat,
                "lng": payload.lng,
                "eta_minutes": trip.eta_minutes,
                "distance_km": trip.distance_km,
            },
        )
        return {
            "ambulance": ambulance_public(ambulance),
            "trip_id": trip.id,
            "eta_minutes": trip.eta_minutes,
            "distance_km": trip.distance_km,
        }
    db.commit()
    await manager.broadcast(
        "ambulance.location",
        {"ambulance_id": ambulance.id, "lat": payload.lat, "lng": payload.lng},
    )
    return {"ambulance": ambulance_public(ambulance)}
