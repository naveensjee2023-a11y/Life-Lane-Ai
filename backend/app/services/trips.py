from __future__ import annotations

import json
import math
import secrets
from datetime import datetime, timezone

from sqlalchemy.orm import Session

from ..constants import (
    CLEARANCE_ADVANCE,
    CLEARANCE_CLEARED,
    CLEARANCE_URGENT,
    PREP_READY,
)
from ..models import (
    Ambulance,
    EmergencyTrip,
    GpsLocation,
    Hospital,
    Junction,
    Patient,
    Route,
    TrafficAlert,
    TripJunction,
)
from .ai import predict_travel_time
from .geo import build_polyline, haversine_km
from .notifications import create_notification, notify_roles

ROUTE_TEMPLATES = (
    ("AI fastest corridor", 1.0, 0.31, 0.00045),
    ("Central arterial", 1.06, 0.56, -0.00032),
    ("Ring road bypass", 1.17, 0.17, 0.00058),
)


def generate_trip_code() -> str:
    stamp = datetime.now(timezone.utc).strftime("%y%m%d-%H%M%S")
    return f"LL-{stamp}-{secrets.token_hex(2).upper()}"


def _point_segment_distance(point: tuple[float, float], start: list[float], end: list[float]) -> tuple[float, float]:
    px, py = point
    ax, ay = start
    bx, by = end
    dx, dy = bx - ax, by - ay
    if dx == 0 and dy == 0:
        return math.hypot(px - ax, py - ay), 0.0
    t = max(0.0, min(1.0, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)))
    cx, cy = ax + t * dx, ay + t * dy
    return math.hypot(px - cx, py - cy), t


def _junction_candidates(db: Session, polyline: list[list[float]], limit: int = 3) -> list[tuple[Junction, float]]:
    junctions = db.query(Junction).filter(Junction.is_active.is_(True)).all()
    scored: list[tuple[Junction, float, float]] = []
    for junction in junctions:
        best_distance = float("inf")
        best_progress = 0.0
        for index in range(len(polyline) - 1):
            distance, segment_progress = _point_segment_distance(
                (junction.lat, junction.lng), polyline[index], polyline[index + 1]
            )
            if distance < best_distance:
                best_distance = distance
                best_progress = (index + segment_progress) / max(1, len(polyline) - 1)
        if best_progress > 0.08 and best_progress < 0.97:
            scored.append((junction, best_distance, best_progress))
    scored.sort(key=lambda item: item[1])
    selected = scored[: max(limit * 2, limit)]
    selected.sort(key=lambda item: item[2])
    return [(junction, progress) for junction, _distance, progress in selected[:limit]]


def create_routes(db: Session, ambulance: Ambulance, hospital: Hospital, severity: str) -> list[Route]:
    straight_distance = haversine_km(ambulance.lat, ambulance.lng, hospital.lat, hospital.lng)
    base_distance = max(1.0, straight_distance * 1.18)
    hour = datetime.now().hour
    routes: list[Route] = []
    for name, distance_factor, traffic_index, curve in ROUTE_TEMPLATES:
        distance = round(base_distance * distance_factor, 2)
        eta, confidence = predict_travel_time(distance, traffic_index, severity, 3, hour)
        route = Route(
            name=name,
            distance_km=distance,
            eta_minutes=eta,
            traffic_index=traffic_index,
            polyline=json.dumps(build_polyline(ambulance.lat, ambulance.lng, hospital.lat, hospital.lng, curve)),
            is_selected=False,
        )
        route._ai_confidence = confidence  # type: ignore[attr-defined]
        routes.append(route)
    best = min(routes, key=lambda route: route.eta_minutes)
    best.is_selected = True
    return routes


def calculate_readiness(trip: EmergencyTrip) -> int:
    resources = trip.hospital.resources
    score = 0
    if resources:
        score += 18 if resources.icu_available > 0 else 0
        score += 12 if resources.er_available > 0 else 0
        score += 10 if resources.ventilator_available > 0 else 0
    if trip.assigned_doctor_id:
        score += 20
        if trip.doctor_status == "accepted":
            score += 5
    if trip.assigned_nurse_id:
        score += 15
    if trip.doctor_prep_status == PREP_READY:
        score += 10
    if trip.nurse_prep_status == PREP_READY:
        score += 10
    trip.readiness = min(100, score)
    return trip.readiness


def _add_alert(
    db: Session,
    trip: EmergencyTrip,
    trip_junction: TripJunction,
    alert_type: str,
    eta_minutes: int,
) -> TrafficAlert:
    urgent = alert_type == "urgent"
    label = "5-minute urgent clearance" if urgent else "10-minute advance warning"
    message = (
        f"Ambulance {trip.ambulance.code} approaching {trip_junction.junction.name} "
        f"in approximately {max(1, eta_minutes)} minute(s). Simulated signal coordination requested."
    )
    alert = TrafficAlert(
        trip=trip,
        junction=trip_junction.junction,
        trip_junction=trip_junction,
        alert_type=alert_type,
        message=message,
        eta_minutes=max(1, eta_minutes),
        status="sent",
    )
    db.add(alert)
    create_notification(
        db,
        title=label,
        message=message,
        severity="critical" if urgent else "warning",
        role_target="traffic",
        trip_id=trip.id,
    )
    return alert


def sync_alerts(db: Session, trip: EmergencyTrip) -> list[TrafficAlert]:
    created: list[TrafficAlert] = []
    for trip_junction in trip.trip_junctions:
        if trip_junction.clearance_status == CLEARANCE_CLEARED:
            continue
        existing = {alert.alert_type for alert in trip_junction.alerts}
        if trip_junction.eta_minutes <= 10 and "advance" not in existing and trip_junction.eta_minutes > 5:
            created.append(_add_alert(db, trip, trip_junction, "advance", trip_junction.eta_minutes))
            trip_junction.clearance_status = CLEARANCE_ADVANCE
        if trip_junction.eta_minutes <= 5:
            if "urgent" not in existing:
                created.append(_add_alert(db, trip, trip_junction, "urgent", trip_junction.eta_minutes))
            trip_junction.clearance_status = CLEARANCE_URGENT
    return created


def create_emergency_trip(
    db: Session,
    *,
    ambulance: Ambulance,
    hospital: Hospital,
    severity: str,
    patient_data: dict,
    clinical_notes: str | None,
) -> EmergencyTrip:
    patient = Patient(severity=severity, **patient_data)
    db.add(patient)
    db.flush()

    routes = create_routes(db, ambulance, hospital, severity)
    selected = next(route for route in routes if route.is_selected)

    trip = EmergencyTrip(
        trip_code=generate_trip_code(),
        ambulance_id=ambulance.id,
        patient_id=patient.id,
        hospital_id=hospital.id,
        severity=severity,
        status="active",
        eta_minutes=selected.eta_minutes,
        distance_km=selected.distance_km,
        ai_confidence=getattr(selected, "_ai_confidence", 0.9),
        clinical_notes=clinical_notes,
    )
    db.add(trip)
    db.flush()

    for route in routes:
        route.trip_id = trip.id
        db.add(route)
        db.flush()
        if route.is_selected:
            polyline = json.loads(route.polyline)
            for sequence, (junction, progress) in enumerate(_junction_candidates(db, polyline), start=1):
                eta = max(0, round(selected.eta_minutes * progress))
                db.add(
                    TripJunction(
                        trip_id=trip.id,
                        junction_id=junction.id,
                        sequence=sequence,
                        eta_minutes=eta,
                        clearance_status="pending",
                    )
                )

    db.add(
        GpsLocation(
            trip_id=trip.id,
            lat=ambulance.lat,
            lng=ambulance.lng,
            speed_kmph=0,
        )
    )
    ambulance.status = "en_route"
    db.flush()
    db.refresh(trip)

    notify_roles(
        db,
        ["hospital_admin"],
        title="Incoming emergency patient",
        message=(
            f"{ambulance.code} is en route with a {severity} priority patient. "
            f"AI ETA {trip.eta_minutes} min. Please prepare the emergency department."
        ),
        severity="critical" if severity == "critical" else "warning",
        hospital_id=hospital.id,
        trip_id=trip.id,
    )
    notify_roles(
        db,
        ["traffic"],
        title="Emergency corridor activated",
        message=f"{ambulance.code} activated a priority corridor toward {hospital.name}.",
        severity="warning",
        trip_id=trip.id,
    )

    sync_alerts(db, trip)
    calculate_readiness(trip)
    db.flush()
    return trip


def refresh_trip_eta(db: Session, trip: EmergencyTrip) -> None:
    ambulance = trip.ambulance
    hospital = trip.hospital
    selected = next((route for route in trip.routes if route.is_selected), None)
    if selected is None:
        return
    remaining = haversine_km(ambulance.lat, ambulance.lng, hospital.lat, hospital.lng) * 1.18
    planned_distance = max(selected.distance_km, 0.5)
    remaining = min(remaining, planned_distance)
    eta, confidence = predict_travel_time(
        max(remaining, 0.2), selected.traffic_index, trip.severity, len(trip.trip_junctions), datetime.now().hour
    )
    trip.distance_km = round(remaining, 2)
    trip.eta_minutes = eta
    trip.ai_confidence = confidence
    selected.eta_minutes = eta

    progress = max(0.0, min(0.99, 1 - remaining / planned_distance))
    junction_count = len(trip.trip_junctions)
    for trip_junction in trip.trip_junctions:
        if trip_junction.clearance_status == CLEARANCE_CLEARED:
            continue
        fraction = trip_junction.sequence / max(1, junction_count + 1)
        if fraction <= progress:
            trip_junction.eta_minutes = 0
        else:
            trip_junction.eta_minutes = max(
                0, round(eta * (fraction - progress) / max(0.01, 1 - progress))
            )
    sync_alerts(db, trip)
    calculate_readiness(trip)
    db.flush()


def update_trip_progress(db: Session, trip: EmergencyTrip, progress_delta: float) -> None:
    selected = next((route for route in trip.routes if route.is_selected), None)
    if selected is None:
        return
    polyline = json.loads(selected.polyline)
    from .geo import interpolate_point

    current_progress = max(0.0, min(1.0, 1 - trip.distance_km / max(selected.distance_km, 0.1)))
    next_progress = min(0.97, current_progress + progress_delta)
    lat, lng = interpolate_point(polyline, next_progress)
    trip.ambulance.lat = lat
    trip.ambulance.lng = lng
    db.add(
        GpsLocation(
            trip_id=trip.id,
            lat=lat,
            lng=lng,
            speed_kmph=round(34 + progress_delta * 80, 1),
        )
    )
    refresh_trip_eta(db, trip)
