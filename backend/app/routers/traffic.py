from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import func
from sqlalchemy.orm import Session

from ..constants import CLEARANCE_CLEARED, CLEARANCE_PENDING, ROLE_ADMIN, ROLE_TRAFFIC
from ..database import get_db
from ..deps import require_roles
from ..models import EmergencyTrip, Junction, TrafficAlert, TripJunction, User
from ..schemas import AlertAcknowledgeRequest, ClearanceRequest
from ..serializers import alert_public, trip_junction_public
from ..services.notifications import audit, create_notification
from ..ws import manager

router = APIRouter(prefix="/traffic", tags=["Traffic clearance"])


@router.get("/alerts")
def list_alerts(
    active_only: bool = True,
    db: Session = Depends(get_db),
    _user: User = Depends(require_roles(ROLE_TRAFFIC, ROLE_ADMIN)),
):
    query = db.query(TrafficAlert).join(EmergencyTrip)
    if active_only:
        query = query.filter(EmergencyTrip.status.in_(["active", "arrived"]))
    alerts = query.order_by(TrafficAlert.created_at.desc()).limit(100).all()
    output = []
    for alert in alerts:
        data = alert_public(alert)
        data["trip"] = {
            "id": alert.trip.id,
            "trip_code": alert.trip.trip_code,
            "severity": alert.trip.severity,
            "eta_minutes": alert.trip.eta_minutes,
            "ambulance_code": alert.trip.ambulance.code,
            "hospital_name": alert.trip.hospital.name,
        }
        output.append(data)
    return output


@router.post("/alerts/{alert_id}/acknowledge")
async def acknowledge_alert(
    alert_id: int,
    payload: AlertAcknowledgeRequest,
    db: Session = Depends(get_db),
    user: User = Depends(require_roles(ROLE_TRAFFIC, ROLE_ADMIN)),
):
    alert = db.get(TrafficAlert, alert_id)
    if alert is None:
        raise HTTPException(status_code=404, detail="Traffic alert not found")
    alert.status = payload.status
    alert.acknowledged_by_id = user.id
    alert.acknowledged_at = datetime.now(timezone.utc)
    if payload.status == "cleared":
        trip_junction = db.get(TripJunction, alert.trip_junction_id)
        if trip_junction:
            trip_junction.clearance_status = CLEARANCE_CLEARED
            trip_junction.cleared_at = datetime.now(timezone.utc)
            trip_junction.cleared_by_id = user.id
            for sibling in trip_junction.alerts:
                sibling.status = "cleared"
                sibling.acknowledged_by_id = user.id
                sibling.acknowledged_at = datetime.now(timezone.utc)
        if alert.trip.ambulance.driver_id:
            create_notification(
                db,
                title="Junction clearance confirmed",
                message=f"{alert.junction.name} is cleared for {alert.trip.ambulance.code}.",
                severity="info",
                user_id=alert.trip.ambulance.driver_id,
                trip_id=alert.trip_id,
            )
    audit(db, user, "traffic.alert_updated", "traffic_alert", alert.id, {"status": payload.status})
    db.commit()
    db.refresh(alert)
    await manager.broadcast(
        "traffic.alert_updated",
        {
            "alert_id": alert.id,
            "trip_id": alert.trip_id,
            "junction_id": alert.junction_id,
            "status": alert.status,
        },
    )
    return alert_public(alert)


@router.get("/junctions")
def list_junctions(
    db: Session = Depends(get_db),
    _user: User = Depends(require_roles(ROLE_TRAFFIC, ROLE_ADMIN)),
):
    junctions = db.query(Junction).filter(Junction.is_active.is_(True)).order_by(Junction.name).all()
    return [
        {
            "id": junction.id,
            "name": junction.name,
            "code": junction.code,
            "city": junction.city,
            "lat": junction.lat,
            "lng": junction.lng,
            "approach": junction.approach,
        }
        for junction in junctions
    ]


@router.post("/trips/{trip_id}/junctions/{trip_junction_id}/clearance")
async def update_junction_clearance(
    trip_id: int,
    trip_junction_id: int,
    payload: ClearanceRequest,
    db: Session = Depends(get_db),
    user: User = Depends(require_roles(ROLE_TRAFFIC, ROLE_ADMIN)),
):
    trip = db.get(EmergencyTrip, trip_id)
    if trip is None:
        raise HTTPException(status_code=404, detail="Emergency trip not found")
    trip_junction = db.get(TripJunction, trip_junction_id)
    if trip_junction is None or trip_junction.trip_id != trip.id:
        raise HTTPException(status_code=404, detail="Junction is not part of this trip")

    trip_junction.clearance_status = payload.status
    if payload.status == CLEARANCE_CLEARED:
        trip_junction.cleared_at = datetime.now(timezone.utc)
        trip_junction.cleared_by_id = user.id
        for alert in trip_junction.alerts:
            alert.status = "cleared"
            alert.acknowledged_by_id = user.id
            alert.acknowledged_at = datetime.now(timezone.utc)
        if trip.ambulance.driver_id:
            create_notification(
                db,
                title="Traffic clearance active",
                message=f"{trip_junction.junction.name} has confirmed simulated signal priority.",
                severity="info",
                user_id=trip.ambulance.driver_id,
                trip_id=trip.id,
            )
        next_junction = (
            db.query(TripJunction)
            .filter(
                TripJunction.trip_id == trip.id,
                TripJunction.sequence > trip_junction.sequence,
                TripJunction.clearance_status != CLEARANCE_CLEARED,
            )
            .order_by(TripJunction.sequence)
            .first()
        )
        if next_junction:
            create_notification(
                db,
                title="Next junction notified",
                message=(
                    f"{next_junction.junction.name} is the next control point, "
                    f"approximately {next_junction.eta_minutes} min away."
                ),
                severity="warning",
                role_target=ROLE_TRAFFIC,
                trip_id=trip.id,
            )
    else:
        trip_junction.cleared_at = None
        trip_junction.cleared_by_id = None
        for alert in trip_junction.alerts:
            alert.status = "sent" if alert.alert_type == "urgent" else "acknowledged"
    audit(
        db,
        user,
        "traffic.clearance_updated",
        "trip_junction",
        trip_junction.id,
        {"status": payload.status, "trip_id": trip.id},
    )
    db.commit()
    db.refresh(trip_junction)
    await manager.broadcast(
        "traffic.clearance_updated",
        {
            "trip_id": trip.id,
            "trip_junction_id": trip_junction.id,
            "junction_name": trip_junction.junction.name,
            "status": trip_junction.clearance_status,
        },
    )
    return trip_junction_public(trip_junction)


@router.get("/overview")
def traffic_overview(
    db: Session = Depends(get_db),
    _user: User = Depends(require_roles(ROLE_TRAFFIC, ROLE_ADMIN)),
):
    active_trips = db.query(EmergencyTrip).filter(EmergencyTrip.status == "active").count()
    pending_alerts = db.query(TrafficAlert).filter(TrafficAlert.status == "sent").count()
    urgent_alerts = (
        db.query(TrafficAlert)
        .filter(TrafficAlert.status == "sent", TrafficAlert.alert_type == "urgent")
        .count()
    )
    cleared = db.query(TripJunction).filter(TripJunction.clearance_status == CLEARANCE_CLEARED).count()
    total = db.query(TripJunction).count() or 1
    return {
        "active_trips": active_trips,
        "pending_alerts": pending_alerts,
        "urgent_alerts": urgent_alerts,
        "junction_clearance_rate": round(cleared / total * 100, 1),
        "junctions_monitored": db.query(Junction).filter(Junction.is_active.is_(True)).count(),
    }
