from __future__ import annotations

import json

from .models import (
    EmergencyTrip,
    Hospital,
    HospitalResource,
    HospitalStaff,
    Junction,
    Notification,
    Route,
    TrafficAlert,
    TripJunction,
    User,
)


def user_public(user: User) -> dict:
    return {
        "id": user.id,
        "email": user.email,
        "full_name": user.full_name,
        "role": user.role,
        "phone": user.phone,
        "is_active": user.is_active,
        "hospital_id": user.hospital_id,
        "hospital_name": user.hospital.name if user.hospital else None,
    }


def resource_public(resource: HospitalResource | None) -> dict | None:
    if resource is None:
        return None
    return {
        "icu_total": resource.icu_total,
        "icu_available": resource.icu_available,
        "er_total": resource.er_total,
        "er_available": resource.er_available,
        "ventilator_total": resource.ventilator_total,
        "ventilator_available": resource.ventilator_available,
        "blood_units": resource.blood_units,
        "updated_at": resource.updated_at,
    }


def hospital_public(hospital: Hospital, include_staff: bool = False) -> dict:
    staff = hospital.staff or []
    available_doctors = sum(
        1 for member in staff if member.staff_role == "doctor" and member.is_available
    )
    available_nurses = sum(
        1 for member in staff if member.staff_role == "nurse" and member.is_available
    )
    incoming = sum(1 for trip in hospital.trips if trip.status == "active")
    output = {
        "id": hospital.id,
        "name": hospital.name,
        "code": hospital.code,
        "address": hospital.address,
        "city": hospital.city,
        "lat": hospital.lat,
        "lng": hospital.lng,
        "phone": hospital.phone,
        "email": hospital.email,
        "is_active": hospital.is_active,
        "resources": resource_public(hospital.resources),
        "available_doctors": available_doctors,
        "available_nurses": available_nurses,
        "incoming_trips": incoming,
    }
    if include_staff:
        output["staff"] = [staff_public(member) for member in staff]
    return output


def staff_public(staff: HospitalStaff) -> dict:
    status = staff.availability.status if staff.availability else ("available" if staff.is_available else "off_duty")
    return {
        "id": staff.id,
        "user_id": staff.user_id,
        "name": staff.user.full_name if staff.user else "",
        "email": staff.user.email if staff.user else "",
        "phone": staff.user.phone if staff.user else None,
        "role": staff.staff_role,
        "department": staff.department,
        "specialization": staff.specialization,
        "is_available": staff.is_available,
        "availability": status,
        "note": staff.availability.note if staff.availability else None,
        "updated_at": staff.availability.updated_at if staff.availability else None,
    }


def patient_public(trip: EmergencyTrip) -> dict:
    patient = trip.patient
    return {
        "id": patient.id,
        "name": patient.name,
        "age": patient.age,
        "gender": patient.gender,
        "condition": patient.condition,
        "severity": patient.severity,
        "blood_group": patient.blood_group,
        "contact": patient.contact,
        "notes": patient.notes,
    }


def route_public(route: Route) -> dict:
    return {
        "id": route.id,
        "name": route.name,
        "distance_km": route.distance_km,
        "eta_minutes": route.eta_minutes,
        "traffic_index": route.traffic_index,
        "traffic_label": "Heavy" if route.traffic_index > 0.5 else "Moderate" if route.traffic_index > 0.3 else "Light",
        "polyline": json.loads(route.polyline),
        "is_selected": route.is_selected,
    }


def trip_junction_public(trip_junction: TripJunction) -> dict:
    junction: Junction = trip_junction.junction
    return {
        "id": trip_junction.id,
        "junction_id": junction.id,
        "name": junction.name,
        "code": junction.code,
        "lat": junction.lat,
        "lng": junction.lng,
        "approach": junction.approach,
        "sequence": trip_junction.sequence,
        "eta_minutes": trip_junction.eta_minutes,
        "clearance_status": trip_junction.clearance_status,
        "cleared_at": trip_junction.cleared_at,
    }


def alert_public(alert: TrafficAlert) -> dict:
    return {
        "id": alert.id,
        "trip_id": alert.trip_id,
        "junction_id": alert.junction_id,
        "junction_name": alert.junction.name if alert.junction else None,
        "trip_junction_id": alert.trip_junction_id,
        "alert_type": alert.alert_type,
        "message": alert.message,
        "eta_minutes": alert.eta_minutes,
        "status": alert.status,
        "created_at": alert.created_at,
        "acknowledged_at": alert.acknowledged_at,
    }


def ambulance_public(ambulance) -> dict:
    return {
        "id": ambulance.id,
        "code": ambulance.code,
        "vehicle_number": ambulance.vehicle_number,
        "status": ambulance.status,
        "lat": ambulance.lat,
        "lng": ambulance.lng,
        "driver_id": ambulance.driver_id,
        "driver_name": ambulance.driver.full_name if ambulance.driver else None,
        "base_hospital_id": ambulance.base_hospital_id,
        "updated_at": ambulance.updated_at,
    }


def trip_summary(trip: EmergencyTrip, include_patient: bool = False) -> dict:
    selected = next((route for route in trip.routes if route.is_selected), None)
    latest_gps = trip.gps_locations[-1] if trip.gps_locations else None
    clearance = {
        "total": len(trip.trip_junctions),
        "cleared": sum(1 for item in trip.trip_junctions if item.clearance_status == "cleared"),
    }
    output = {
        "id": trip.id,
        "trip_code": trip.trip_code,
        "status": trip.status,
        "severity": trip.severity,
        "started_at": trip.started_at,
        "arrived_at": trip.arrived_at,
        "completed_at": trip.completed_at,
        "eta_minutes": trip.eta_minutes,
        "distance_km": trip.distance_km,
        "ai_confidence": trip.ai_confidence,
        "readiness": trip.readiness,
        "doctor_status": trip.doctor_status,
        "nurse_status": trip.nurse_status,
        "doctor_prep_status": trip.doctor_prep_status,
        "nurse_prep_status": trip.nurse_prep_status,
        "ambulance": ambulance_public(trip.ambulance),
        "hospital": {
            "id": trip.hospital.id,
            "name": trip.hospital.name,
            "address": trip.hospital.address,
            "lat": trip.hospital.lat,
            "lng": trip.hospital.lng,
        },
        "selected_route": route_public(selected) if selected else None,
        "current_location": {
            "lat": latest_gps.lat if latest_gps else trip.ambulance.lat,
            "lng": latest_gps.lng if latest_gps else trip.ambulance.lng,
        },
        "junctions": [trip_junction_public(item) for item in trip.trip_junctions],
        "clearance": clearance,
        "assigned_doctor": staff_public(trip.assigned_doctor) if trip.assigned_doctor else None,
        "assigned_nurse": staff_public(trip.assigned_nurse) if trip.assigned_nurse else None,
        "handover": (
            {
                "confirmed_at": trip.handover.confirmed_at,
                "notes": trip.handover.notes,
                "confirmed_by": trip.handover.confirmed_by.full_name,
            }
            if trip.handover
            else None
        ),
    }
    if include_patient:
        output["patient"] = patient_public(trip)
    return output


def trip_detail(trip: EmergencyTrip, include_patient: bool = True) -> dict:
    output = trip_summary(trip, include_patient)
    output.update(
        {
            "routes": [route_public(route) for route in trip.routes],
            "alerts": [alert_public(alert) for alert in trip.alerts],
            "hospital_resources": resource_public(trip.hospital.resources),
            "clinical_notes": trip.clinical_notes,
            "latest_gps": (
                {
                    "lat": trip.gps_locations[-1].lat,
                    "lng": trip.gps_locations[-1].lng,
                    "speed_kmph": trip.gps_locations[-1].speed_kmph,
                    "recorded_at": trip.gps_locations[-1].recorded_at,
                }
                if trip.gps_locations
                else None
            ),
        }
    )
    return output


def notification_public(notification: Notification) -> dict:
    return {
        "id": notification.id,
        "title": notification.title,
        "message": notification.message,
        "severity": notification.severity,
        "is_read": notification.is_read,
        "created_at": notification.created_at,
        "trip_id": notification.trip_id,
        "role_target": notification.role_target,
        "hospital_id": notification.hospital_id,
    }
