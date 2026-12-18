from collections import Counter, defaultdict
from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import func
from sqlalchemy.orm import Session

from ..constants import ROLE_ADMIN, USER_ROLES
from ..database import get_db
from ..deps import require_roles
from ..models import (
    Ambulance,
    AuditLog,
    EmergencyTrip,
    Hospital,
    HospitalStaff,
    Junction,
    Notification,
    TrafficAlert,
    TripJunction,
    User,
)
from ..schemas import UserAdminUpdateRequest
from ..serializers import (
    ambulance_public,
    hospital_public,
    trip_summary,
    user_public,
)
from ..services.notifications import audit

router = APIRouter(prefix="/admin", tags=["Administration"])


@router.get("/overview")
def overview(
    db: Session = Depends(get_db),
    _user: User = Depends(require_roles(ROLE_ADMIN)),
):
    now = datetime.now(timezone.utc)
    active_trips = db.query(EmergencyTrip).filter(EmergencyTrip.status == "active").all()
    completed_trips = db.query(EmergencyTrip).filter(EmergencyTrip.status == "completed").all()
    avg_eta = (
        db.query(func.avg(EmergencyTrip.eta_minutes))
        .filter(EmergencyTrip.status == "active")
        .scalar()
        or 0
    )
    avg_readiness = (
        db.query(func.avg(EmergencyTrip.readiness))
        .filter(EmergencyTrip.status == "active")
        .scalar()
        or 0
    )
    now_naive = now.replace(tzinfo=None)
    stopped_times = []
    for trip in completed_trips:
        start = trip.started_at.replace(tzinfo=None) if trip.started_at.tzinfo else trip.started_at
        end = trip.completed_at.replace(tzinfo=None) if trip.completed_at and trip.completed_at.tzinfo else trip.completed_at
        if end:
            stopped_times.append((end - start).total_seconds() / 60)
    avg_response = sum(stopped_times) / len(stopped_times) if stopped_times else 0

    severities = Counter(trip.severity for trip in db.query(EmergencyTrip).all())
    weekly_labels = []
    weekly_counts = []
    for offset in range(6, -1, -1):
        day = (now_naive - timedelta(days=offset)).date()
        weekly_labels.append(day.strftime("%a"))
        weekly_counts.append(
            db.query(EmergencyTrip)
            .filter(func.date(EmergencyTrip.started_at) == day)
            .count()
        )

    alerts = db.query(TrafficAlert).all()
    cleared = db.query(TripJunction).filter(TripJunction.clearance_status == "cleared").count()
    total_junctions = db.query(TripJunction).count() or 1
    hospitals = db.query(Hospital).order_by(Hospital.name).all()

    return {
        "kpis": {
            "total_ambulances": db.query(Ambulance).count(),
            "active_ambulances": db.query(Ambulance).filter(Ambulance.status == "en_route").count(),
            "active_trips": len(active_trips),
            "total_hospitals": len(hospitals),
            "traffic_users": db.query(User).filter(User.role == "traffic", User.is_active.is_(True)).count(),
            "total_users": db.query(User).filter(User.is_active.is_(True)).count(),
            "avg_eta_minutes": round(float(avg_eta), 1),
            "avg_readiness": round(float(avg_readiness), 1),
            "avg_response_minutes": round(avg_response, 1),
            "pending_alerts": sum(1 for alert in alerts if alert.status == "sent"),
            "junction_clearance_rate": round(cleared / total_junctions * 100, 1),
            "junctions_monitored": db.query(Junction).filter(Junction.is_active.is_(True)).count(),
        },
        "weekly": {"labels": weekly_labels, "trips": weekly_counts},
        "severity_distribution": [
            {"severity": severity, "count": severities.get(severity, 0)}
            for severity in ("critical", "high", "moderate", "low")
        ],
        "hospitals": [hospital_public(hospital) for hospital in hospitals],
        "active_trips": [trip_summary(trip, include_patient=True) for trip in active_trips],
        "recent_trips": [
            trip_summary(trip, include_patient=True)
            for trip in db.query(EmergencyTrip)
            .order_by(EmergencyTrip.started_at.desc())
            .limit(12)
            .all()
        ],
        "ambulances": [ambulance_public(ambulance) for ambulance in db.query(Ambulance).order_by(Ambulance.code).all()],
        "generated_at": now,
    }


@router.get("/users")
def list_users(
    search: str | None = Query(default=None),
    role: str | None = Query(default=None),
    db: Session = Depends(get_db),
    _user: User = Depends(require_roles(ROLE_ADMIN)),
):
    query = db.query(User)
    if search:
        like = f"%{search.lower()}%"
        query = query.filter(func.lower(User.full_name).like(like) | func.lower(User.email).like(like))
    if role:
        query = query.filter(User.role == role)
    users = query.order_by(User.role, User.full_name).all()
    return [user_public(user) for user in users]


@router.patch("/users/{user_id}")
def update_user(
    user_id: int,
    payload: UserAdminUpdateRequest,
    db: Session = Depends(get_db),
    admin: User = Depends(require_roles(ROLE_ADMIN)),
):
    user = db.get(User, user_id)
    if user is None:
        raise HTTPException(status_code=404, detail="User not found")
    updates = payload.model_dump(exclude_unset=True)
    if user.id == admin.id and updates.get("is_active") is False:
        raise HTTPException(status_code=422, detail="You cannot disable your own admin account")
    if "role" in updates and updates["role"] not in USER_ROLES:
        raise HTTPException(status_code=422, detail="Invalid role")
    if "role" in updates and updates["role"] in ("hospital_admin", "doctor", "nurse") and not (updates.get("hospital_id") or user.hospital_id):
        raise HTTPException(status_code=422, detail="Hospital role requires a hospital")
    for key, value in updates.items():
        setattr(user, key, value)
    audit(db, admin, "user.updated", "user", user.id, updates)
    db.commit()
    db.refresh(user)
    return user_public(user)


@router.get("/audit-logs")
def audit_logs(
    limit: int = Query(default=50, ge=1, le=200),
    db: Session = Depends(get_db),
    _user: User = Depends(require_roles(ROLE_ADMIN)),
):
    logs = db.query(AuditLog).order_by(AuditLog.created_at.desc()).limit(limit).all()
    return [
        {
            "id": log.id,
            "action": log.action,
            "entity": log.entity,
            "entity_id": log.entity_id,
            "detail": log.detail,
            "created_at": log.created_at,
            "user": log.user.full_name if log.user else "System",
        }
        for log in logs
    ]
