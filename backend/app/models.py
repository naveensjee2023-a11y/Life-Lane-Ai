from __future__ import annotations

from datetime import datetime, timezone

from sqlalchemy import Boolean, DateTime, Float, ForeignKey, Index, Integer, String, Text, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship

from .database import Base


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class User(Base):
    __tablename__ = "users"

    id: Mapped[int] = mapped_column(primary_key=True)
    email: Mapped[str] = mapped_column(String(255), unique=True, index=True)
    password_hash: Mapped[str] = mapped_column(String(255))
    full_name: Mapped[str] = mapped_column(String(160))
    role: Mapped[str] = mapped_column(String(32), index=True)
    phone: Mapped[str | None] = mapped_column(String(32), nullable=True)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)
    hospital_id: Mapped[int | None] = mapped_column(ForeignKey("hospitals.id"), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)

    hospital: Mapped[Hospital | None] = relationship(back_populates="users", foreign_keys=[hospital_id])
    ambulance: Mapped[Ambulance | None] = relationship(
        back_populates="driver", uselist=False, foreign_keys="Ambulance.driver_id"
    )
    staff_profile: Mapped[HospitalStaff | None] = relationship(
        back_populates="user", uselist=False, foreign_keys="HospitalStaff.user_id"
    )
    notifications: Mapped[list[Notification]] = relationship(back_populates="user")


class Hospital(Base):
    __tablename__ = "hospitals"

    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(180))
    code: Mapped[str] = mapped_column(String(32), unique=True, index=True)
    address: Mapped[str] = mapped_column(String(300))
    city: Mapped[str] = mapped_column(String(100))
    lat: Mapped[float] = mapped_column(Float)
    lng: Mapped[float] = mapped_column(Float)
    phone: Mapped[str] = mapped_column(String(32))
    email: Mapped[str] = mapped_column(String(255))
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)

    users: Mapped[list[User]] = relationship(back_populates="hospital", foreign_keys="User.hospital_id")
    staff: Mapped[list[HospitalStaff]] = relationship(back_populates="hospital")
    resources: Mapped[HospitalResource | None] = relationship(
        back_populates="hospital", uselist=False, cascade="all, delete-orphan"
    )
    ambulances: Mapped[list[Ambulance]] = relationship(back_populates="base_hospital")
    trips: Mapped[list[EmergencyTrip]] = relationship(back_populates="hospital")
    notifications: Mapped[list[Notification]] = relationship(back_populates="hospital")


class Ambulance(Base):
    __tablename__ = "ambulances"

    id: Mapped[int] = mapped_column(primary_key=True)
    code: Mapped[str] = mapped_column(String(32), unique=True, index=True)
    vehicle_number: Mapped[str] = mapped_column(String(32), unique=True)
    driver_id: Mapped[int | None] = mapped_column(ForeignKey("users.id"), unique=True, nullable=True)
    base_hospital_id: Mapped[int | None] = mapped_column(ForeignKey("hospitals.id"), nullable=True)
    status: Mapped[str] = mapped_column(String(32), default="available", index=True)
    lat: Mapped[float] = mapped_column(Float)
    lng: Mapped[float] = mapped_column(Float)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, onupdate=utcnow)

    driver: Mapped[User | None] = relationship(back_populates="ambulance", foreign_keys=[driver_id])
    base_hospital: Mapped[Hospital | None] = relationship(back_populates="ambulances")
    trips: Mapped[list[EmergencyTrip]] = relationship(back_populates="ambulance")


class Patient(Base):
    __tablename__ = "patients"

    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(160))
    age: Mapped[int] = mapped_column(Integer)
    gender: Mapped[str] = mapped_column(String(24))
    condition: Mapped[str] = mapped_column(String(300))
    severity: Mapped[str] = mapped_column(String(24), index=True)
    blood_group: Mapped[str | None] = mapped_column(String(8), nullable=True)
    contact: Mapped[str | None] = mapped_column(String(40), nullable=True)
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)

    trips: Mapped[list[EmergencyTrip]] = relationship(back_populates="patient")


class EmergencyTrip(Base):
    __tablename__ = "emergency_trips"
    __table_args__ = (
        Index("ix_emergency_trips_status_started", "status", "started_at"),
        Index("ix_emergency_trips_hospital_status", "hospital_id", "status"),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    trip_code: Mapped[str] = mapped_column(String(40), unique=True, index=True)
    ambulance_id: Mapped[int] = mapped_column(ForeignKey("ambulances.id"))
    patient_id: Mapped[int] = mapped_column(ForeignKey("patients.id"))
    hospital_id: Mapped[int] = mapped_column(ForeignKey("hospitals.id"))
    status: Mapped[str] = mapped_column(String(32), default="active", index=True)
    severity: Mapped[str] = mapped_column(String(24), index=True)
    started_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    arrived_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    completed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    eta_minutes: Mapped[int] = mapped_column(Integer, default=0)
    distance_km: Mapped[float] = mapped_column(Float, default=0)
    ai_confidence: Mapped[float] = mapped_column(Float, default=0.9)
    readiness: Mapped[int] = mapped_column(Integer, default=0)
    assigned_doctor_id: Mapped[int | None] = mapped_column(ForeignKey("hospital_staff.id"), nullable=True)
    assigned_nurse_id: Mapped[int | None] = mapped_column(ForeignKey("hospital_staff.id"), nullable=True)
    doctor_status: Mapped[str] = mapped_column(String(24), default="unassigned")
    nurse_status: Mapped[str] = mapped_column(String(24), default="unassigned")
    doctor_prep_status: Mapped[str] = mapped_column(String(24), default="pending")
    nurse_prep_status: Mapped[str] = mapped_column(String(24), default="pending")
    clinical_notes: Mapped[str | None] = mapped_column(Text, nullable=True)

    ambulance: Mapped[Ambulance] = relationship(back_populates="trips")
    patient: Mapped[Patient] = relationship(back_populates="trips")
    hospital: Mapped[Hospital] = relationship(back_populates="trips")
    routes: Mapped[list[Route]] = relationship(
        back_populates="trip", cascade="all, delete-orphan", order_by="Route.eta_minutes"
    )
    gps_locations: Mapped[list[GpsLocation]] = relationship(
        back_populates="trip", cascade="all, delete-orphan", order_by="GpsLocation.recorded_at"
    )
    trip_junctions: Mapped[list[TripJunction]] = relationship(
        back_populates="trip", cascade="all, delete-orphan", order_by="TripJunction.sequence"
    )
    alerts: Mapped[list[TrafficAlert]] = relationship(
        back_populates="trip", cascade="all, delete-orphan", order_by="TrafficAlert.created_at"
    )
    assigned_doctor: Mapped[HospitalStaff | None] = relationship(
        back_populates="doctor_trips", foreign_keys=[assigned_doctor_id]
    )
    assigned_nurse: Mapped[HospitalStaff | None] = relationship(
        back_populates="nurse_trips", foreign_keys=[assigned_nurse_id]
    )
    handover: Mapped[PatientHandover | None] = relationship(
        back_populates="trip", uselist=False, cascade="all, delete-orphan"
    )
    notifications: Mapped[list[Notification]] = relationship(back_populates="trip")


class GpsLocation(Base):
    __tablename__ = "gps_locations"
    __table_args__ = (Index("ix_gps_locations_trip_time", "trip_id", "recorded_at"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    trip_id: Mapped[int] = mapped_column(ForeignKey("emergency_trips.id"))
    lat: Mapped[float] = mapped_column(Float)
    lng: Mapped[float] = mapped_column(Float)
    speed_kmph: Mapped[float] = mapped_column(Float, default=0)
    recorded_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)

    trip: Mapped[EmergencyTrip] = relationship(back_populates="gps_locations")


class Route(Base):
    __tablename__ = "routes"

    id: Mapped[int] = mapped_column(primary_key=True)
    trip_id: Mapped[int] = mapped_column(ForeignKey("emergency_trips.id"))
    name: Mapped[str] = mapped_column(String(120))
    distance_km: Mapped[float] = mapped_column(Float)
    eta_minutes: Mapped[int] = mapped_column(Integer)
    traffic_index: Mapped[float] = mapped_column(Float)
    polyline: Mapped[str] = mapped_column(Text)
    is_selected: Mapped[bool] = mapped_column(Boolean, default=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)

    trip: Mapped[EmergencyTrip] = relationship(back_populates="routes")


class Junction(Base):
    __tablename__ = "junctions"

    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(180))
    code: Mapped[str] = mapped_column(String(32), unique=True, index=True)
    city: Mapped[str] = mapped_column(String(100))
    lat: Mapped[float] = mapped_column(Float)
    lng: Mapped[float] = mapped_column(Float)
    approach: Mapped[str | None] = mapped_column(String(120), nullable=True)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)

    trip_junctions: Mapped[list[TripJunction]] = relationship(back_populates="junction")
    alerts: Mapped[list[TrafficAlert]] = relationship(back_populates="junction")


class TripJunction(Base):
    __tablename__ = "trip_junctions"
    __table_args__ = (UniqueConstraint("trip_id", "junction_id", name="uq_trip_junction"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    trip_id: Mapped[int] = mapped_column(ForeignKey("emergency_trips.id"))
    junction_id: Mapped[int] = mapped_column(ForeignKey("junctions.id"))
    sequence: Mapped[int] = mapped_column(Integer)
    eta_minutes: Mapped[int] = mapped_column(Integer)
    clearance_status: Mapped[str] = mapped_column(String(32), default="pending")
    cleared_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    cleared_by_id: Mapped[int | None] = mapped_column(ForeignKey("users.id"), nullable=True)

    trip: Mapped[EmergencyTrip] = relationship(back_populates="trip_junctions")
    junction: Mapped[Junction] = relationship(back_populates="trip_junctions")
    cleared_by: Mapped[User | None] = relationship(foreign_keys=[cleared_by_id])
    alerts: Mapped[list[TrafficAlert]] = relationship(back_populates="trip_junction")


class TrafficAlert(Base):
    __tablename__ = "traffic_alerts"
    __table_args__ = (Index("ix_traffic_alerts_trip_status", "trip_id", "status"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    trip_id: Mapped[int] = mapped_column(ForeignKey("emergency_trips.id"))
    junction_id: Mapped[int] = mapped_column(ForeignKey("junctions.id"))
    trip_junction_id: Mapped[int] = mapped_column(ForeignKey("trip_junctions.id"))
    alert_type: Mapped[str] = mapped_column(String(24))
    message: Mapped[str] = mapped_column(String(400))
    eta_minutes: Mapped[int] = mapped_column(Integer)
    status: Mapped[str] = mapped_column(String(24), default="sent", index=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    acknowledged_by_id: Mapped[int | None] = mapped_column(ForeignKey("users.id"), nullable=True)
    acknowledged_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)

    trip: Mapped[EmergencyTrip] = relationship(back_populates="alerts")
    junction: Mapped[Junction] = relationship(back_populates="alerts")
    trip_junction: Mapped[TripJunction] = relationship(back_populates="alerts")
    acknowledged_by: Mapped[User | None] = relationship(foreign_keys=[acknowledged_by_id])


class HospitalStaff(Base):
    __tablename__ = "hospital_staff"

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), unique=True)
    hospital_id: Mapped[int] = mapped_column(ForeignKey("hospitals.id"), index=True)
    staff_role: Mapped[str] = mapped_column(String(24), index=True)
    department: Mapped[str] = mapped_column(String(100))
    specialization: Mapped[str | None] = mapped_column(String(120), nullable=True)
    is_available: Mapped[bool] = mapped_column(Boolean, default=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)

    user: Mapped[User] = relationship(back_populates="staff_profile")
    hospital: Mapped[Hospital] = relationship(back_populates="staff")
    availability: Mapped[StaffAvailability | None] = relationship(
        back_populates="staff", uselist=False, cascade="all, delete-orphan"
    )
    doctor_trips: Mapped[list[EmergencyTrip]] = relationship(
        back_populates="assigned_doctor", foreign_keys="EmergencyTrip.assigned_doctor_id"
    )
    nurse_trips: Mapped[list[EmergencyTrip]] = relationship(
        back_populates="assigned_nurse", foreign_keys="EmergencyTrip.assigned_nurse_id"
    )


class StaffAvailability(Base):
    __tablename__ = "staff_availability"

    id: Mapped[int] = mapped_column(primary_key=True)
    staff_id: Mapped[int] = mapped_column(ForeignKey("hospital_staff.id"), unique=True)
    status: Mapped[str] = mapped_column(String(24), default="available")
    note: Mapped[str | None] = mapped_column(String(240), nullable=True)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, onupdate=utcnow)

    staff: Mapped[HospitalStaff] = relationship(back_populates="availability")


class HospitalResource(Base):
    __tablename__ = "hospital_resources"

    id: Mapped[int] = mapped_column(primary_key=True)
    hospital_id: Mapped[int] = mapped_column(ForeignKey("hospitals.id"), unique=True)
    icu_total: Mapped[int] = mapped_column(Integer, default=0)
    icu_available: Mapped[int] = mapped_column(Integer, default=0)
    er_total: Mapped[int] = mapped_column(Integer, default=0)
    er_available: Mapped[int] = mapped_column(Integer, default=0)
    ventilator_total: Mapped[int] = mapped_column(Integer, default=0)
    ventilator_available: Mapped[int] = mapped_column(Integer, default=0)
    blood_units: Mapped[int] = mapped_column(Integer, default=0)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, onupdate=utcnow)

    hospital: Mapped[Hospital] = relationship(back_populates="resources")


class Notification(Base):
    __tablename__ = "notifications"
    __table_args__ = (Index("ix_notifications_target_read", "user_id", "is_read"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int | None] = mapped_column(ForeignKey("users.id"), nullable=True, index=True)
    role_target: Mapped[str | None] = mapped_column(String(32), nullable=True, index=True)
    hospital_id: Mapped[int | None] = mapped_column(ForeignKey("hospitals.id"), nullable=True, index=True)
    trip_id: Mapped[int | None] = mapped_column(ForeignKey("emergency_trips.id"), nullable=True)
    title: Mapped[str] = mapped_column(String(180))
    message: Mapped[str] = mapped_column(String(500))
    severity: Mapped[str] = mapped_column(String(24), default="info")
    is_read: Mapped[bool] = mapped_column(Boolean, default=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)

    user: Mapped[User | None] = relationship(back_populates="notifications")
    hospital: Mapped[Hospital | None] = relationship(back_populates="notifications")
    trip: Mapped[EmergencyTrip | None] = relationship(back_populates="notifications")


class PatientHandover(Base):
    __tablename__ = "patient_handover"

    id: Mapped[int] = mapped_column(primary_key=True)
    trip_id: Mapped[int] = mapped_column(ForeignKey("emergency_trips.id"), unique=True)
    hospital_id: Mapped[int] = mapped_column(ForeignKey("hospitals.id"))
    confirmed_by_id: Mapped[int] = mapped_column(ForeignKey("users.id"))
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    confirmed_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)

    trip: Mapped[EmergencyTrip] = relationship(back_populates="handover")
    hospital: Mapped[Hospital] = relationship()
    confirmed_by: Mapped[User] = relationship()


class AuditLog(Base):
    __tablename__ = "audit_logs"

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int | None] = mapped_column(ForeignKey("users.id"), nullable=True)
    action: Mapped[str] = mapped_column(String(120), index=True)
    entity: Mapped[str] = mapped_column(String(80))
    entity_id: Mapped[int | None] = mapped_column(Integer, nullable=True)
    detail: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)

    user: Mapped[User | None] = relationship()
