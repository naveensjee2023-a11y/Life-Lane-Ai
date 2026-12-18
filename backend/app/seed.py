from __future__ import annotations

import random
from datetime import datetime, timedelta, timezone

from sqlalchemy.orm import Session

from .constants import ROLE_ADMIN, ROLE_DRIVER, ROLE_DOCTOR, ROLE_HOSPITAL_ADMIN, ROLE_NURSE, ROLE_TRAFFIC
from .database import Base, SessionLocal, engine
from .models import (
    Ambulance,
    EmergencyTrip,
    Hospital,
    HospitalResource,
    HospitalStaff,
    Junction,
    Patient,
    StaffAvailability,
    User,
    utcnow,
)
from .security import hash_password
from .services.notifications import create_notification
from .services.trips import calculate_readiness, create_emergency_trip, update_trip_progress

DEMO_PASSWORD = "Demo@123"

HOSPITALS = [
    {
        "name": "St. Mary's Critical Care",
        "code": "STMARYS",
        "address": "12 Cathedral Road, Chennai",
        "city": "Chennai",
        "lat": 13.0602,
        "lng": 80.2707,
        "phone": "+91 44 4000 1100",
        "email": "emergency@stmarys.example",
        "resources": (18, 6, 24, 9, 12, 4, 180),
    },
    {
        "name": "Apollo Emergency Hospital",
        "code": "APOLLO",
        "address": "21 Greams Lane, Chennai",
        "city": "Chennai",
        "lat": 13.0645,
        "lng": 80.2512,
        "phone": "+91 44 4000 2200",
        "email": "er@apollo.example",
        "resources": (22, 8, 30, 12, 14, 6, 240),
    },
    {
        "name": "CityCare Trauma Center",
        "code": "CITYCARE",
        "address": "88 Anna Salai, Chennai",
        "city": "Chennai",
        "lat": 13.0406,
        "lng": 80.2335,
        "phone": "+91 44 4000 3300",
        "email": "trauma@citycare.example",
        "resources": (14, 4, 20, 7, 9, 3, 120),
    },
]

JUNCTIONS = [
    ("Guindy Signal", "JN-GUINDY", 13.0100, 80.2150, "Guindy arterial"),
    ("Saidapet Junction", "JN-SAIDAPET", 13.0210, 80.2230, "Anna Salai northbound"),
    ("Nandanam Signal", "JN-NANDANAM", 13.0310, 80.2400, "Nandanam approach"),
    ("Teynampet Junction", "JN-TEYNAMPET", 13.0380, 80.2450, "Teynampet corridor"),
    ("Anna Salai Junction", "JN-ANNASALAI", 13.0480, 80.2490, "Anna Salai central"),
    ("Gemini Flyover", "JN-GEMINI", 13.0600, 80.2500, "Gemini approach"),
    ("Egmore Signal", "JN-EGMORE", 13.0790, 80.2620, "Egmore junction"),
    ("Marina Junction", "JN-MARINA", 13.0520, 80.2800, "Marina Beach Road"),
    ("Adyar Signal", "JN-ADYAR", 13.0060, 80.2570, "Adyar corridor"),
    ("Kathipara Junction", "JN-KATHIPARA", 13.0070, 80.2200, "Kathipara cloverleaf"),
]


def _create_staff(db: Session, user: User, hospital: Hospital, role: str, department: str, specialization: str | None = None) -> HospitalStaff:
    staff = HospitalStaff(
        user_id=user.id,
        hospital_id=hospital.id,
        staff_role=role,
        department=department,
        specialization=specialization,
        is_available=True,
    )
    db.add(staff)
    db.flush()
    db.add(StaffAvailability(staff_id=staff.id, status="available"))
    return staff


def seed_database(db: Session) -> None:
    hospitals: list[Hospital] = []
    for item in HOSPITALS:
        resources = item["resources"]
        hospital = Hospital(
            name=item["name"],
            code=item["code"],
            address=item["address"],
            city=item["city"],
            lat=item["lat"],
            lng=item["lng"],
            phone=item["phone"],
            email=item["email"],
        )
        db.add(hospital)
        db.flush()
        db.add(
            HospitalResource(
                hospital_id=hospital.id,
                icu_total=resources[0],
                icu_available=resources[1],
                er_total=resources[2],
                er_available=resources[3],
                ventilator_total=resources[4],
                ventilator_available=resources[5],
                blood_units=resources[6],
            )
        )
        hospitals.append(hospital)
    db.flush()

    for name, code, lat, lng, approach in JUNCTIONS:
        db.add(Junction(name=name, code=code, city="Chennai", lat=lat, lng=lng, approach=approach))
    db.flush()

    st_marys = hospitals[0]
    password = hash_password(DEMO_PASSWORD)
    admin = User(
        email="admin@lifelane.ai",
        password_hash=password,
        full_name="Aarav Menon",
        role=ROLE_ADMIN,
        phone="+91 90000 10001",
    )
    traffic = User(
        email="traffic@lifelane.ai",
        password_hash=password,
        full_name="Inspector Nisha Rao",
        role=ROLE_TRAFFIC,
        phone="+91 90000 10002",
    )
    hospital_admin = User(
        email="hospital@lifelane.ai",
        password_hash=password,
        full_name="Dr. Meera Shah",
        role=ROLE_HOSPITAL_ADMIN,
        hospital_id=st_marys.id,
        phone="+91 90000 10003",
    )
    driver = User(
        email="driver@lifelane.ai",
        password_hash=password,
        full_name="Arjun Kumar",
        role=ROLE_DRIVER,
        phone="+91 90000 10004",
    )
    driver2 = User(
        email="driver2@lifelane.ai",
        password_hash=password,
        full_name="Vikram Raj",
        role=ROLE_DRIVER,
        phone="+91 90000 10005",
    )
    doctor = User(
        email="doctor@lifelane.ai",
        password_hash=password,
        full_name="Dr. Ananya Rao",
        role=ROLE_DOCTOR,
        hospital_id=st_marys.id,
        phone="+91 90000 10006",
    )
    nurse = User(
        email="nurse@lifelane.ai",
        password_hash=password,
        full_name="Priya Nair",
        role=ROLE_NURSE,
        hospital_id=st_marys.id,
        phone="+91 90000 10007",
    )
    doctor2 = User(
        email="doctor2@lifelane.ai",
        password_hash=password,
        full_name="Dr. Karthik Iyer",
        role=ROLE_DOCTOR,
        hospital_id=st_marys.id,
        phone="+91 90000 10008",
    )
    nurse2 = User(
        email="nurse2@lifelane.ai",
        password_hash=password,
        full_name="Nurse Sneha Das",
        role=ROLE_NURSE,
        hospital_id=st_marys.id,
        phone="+91 90000 10009",
    )
    db.add_all([admin, traffic, hospital_admin, driver, driver2, doctor, nurse, doctor2, nurse2])
    db.flush()
    doctor_staff = _create_staff(db, doctor, st_marys, ROLE_DOCTOR, "Emergency Medicine", "Trauma & critical care")
    nurse_staff = _create_staff(db, nurse, st_marys, ROLE_NURSE, "Emergency Department", "Triage")
    _create_staff(db, doctor2, st_marys, ROLE_DOCTOR, "Cardiology", "Interventional cardiology")
    _create_staff(db, nurse2, st_marys, ROLE_NURSE, "Critical Care", "ICU")

    ambulance = Ambulance(
        code="AMB-101",
        vehicle_number="TN-01-EM-101",
        driver_id=driver.id,
        base_hospital_id=hospitals[1].id,
        status="available",
        lat=13.0125,
        lng=80.2145,
    )
    ambulance2 = Ambulance(
        code="AMB-102",
        vehicle_number="TN-01-EM-102",
        driver_id=driver2.id,
        base_hospital_id=st_marys.id,
        status="available",
        lat=13.0102,
        lng=80.2105,
    )
    ambulance3 = Ambulance(
        code="AMB-103",
        vehicle_number="TN-01-EM-103",
        base_hospital_id=hospitals[2].id,
        status="offline",
        lat=13.0410,
        lng=80.2380,
    )
    db.add_all([ambulance, ambulance2, ambulance3])
    db.flush()

    trip = create_emergency_trip(
        db,
        ambulance=ambulance2,
        hospital=st_marys,
        severity="critical",
        patient_data={
            "name": "Ravi Kumar",
            "age": 54,
            "gender": "Male",
            "condition": "Severe chest pain with suspected myocardial infarction",
            "blood_group": "B+",
            "contact": "+91 98765 43210",
            "notes": "Conscious, oxygen support started. ECG transmitted to hospital.",
        },
        clinical_notes="Priority cardiac case. Keep cath-lab team on standby.",
    )
    trip.assigned_doctor_id = doctor_staff.id
    trip.assigned_nurse_id = nurse_staff.id
    trip.doctor_status = "pending"
    trip.nurse_status = "pending"
    doctor_staff.is_available = False
    nurse_staff.is_available = False
    if doctor_staff.availability:
        doctor_staff.availability.status = "busy"
    if nurse_staff.availability:
        nurse_staff.availability.status = "busy"
    calculate_readiness(trip)
    create_notification(
        db,
        title="Emergency assignment",
        message="You are assigned to critical emergency LL-DEMO for Ravi Kumar. Review the case and accept.",
        severity="critical",
        user_id=doctor.id,
        hospital_id=st_marys.id,
        trip_id=trip.id,
    )
    create_notification(
        db,
        title="Emergency preparation assignment",
        message="Prepare the resuscitation bay for incoming critical patient Ravi Kumar.",
        severity="warning",
        user_id=nurse.id,
        hospital_id=st_marys.id,
        trip_id=trip.id,
    )
    update_trip_progress(db, trip, 0.22)

    severities = ["critical", "high", "high", "moderate", "critical", "moderate", "high", "low", "critical", "high"]
    for index, severity in enumerate(severities):
        started = utcnow() - timedelta(days=index // 2 + 1, hours=index + 2)
        duration = random.randint(16, 38)
        patient = Patient(
            name=f"Demo Patient {index + 1}",
            age=random.randint(18, 78),
            gender=random.choice(["Male", "Female", "Other"]),
            condition=random.choice(["Road traffic injury", "Cardiac emergency", "Respiratory distress", "Stroke symptoms"]),
            severity=severity,
            blood_group=random.choice(["A+", "B+", "O+", "AB+"]),
            notes="Historical demo case.",
        )
        db.add(patient)
        db.flush()
        db.add(
            EmergencyTrip(
                trip_code=f"LL-HIST-{index + 1:03d}",
                ambulance_id=random.choice([ambulance.id, ambulance2.id, ambulance3.id]),
                patient_id=patient.id,
                hospital_id=random.choice(hospitals).id,
                status="completed",
                severity=severity,
                started_at=started,
                arrived_at=started + timedelta(minutes=max(5, duration - 4)),
                completed_at=started + timedelta(minutes=duration),
                eta_minutes=random.randint(10, 28),
                distance_km=round(random.uniform(4.5, 18.0), 1),
                ai_confidence=round(random.uniform(0.78, 0.96), 2),
                readiness=random.choice([100, 100, 92, 88]),
                doctor_status="accepted",
                nurse_status="accepted",
                doctor_prep_status="ready",
                nurse_prep_status="ready",
                clinical_notes="Historical record for analytics.",
            )
        )

    calculate_readiness(trip)
    db.commit()


def ensure_seed() -> None:
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        if db.query(User).count() == 0:
            seed_database(db)
    finally:
        db.close()


if __name__ == "__main__":
    ensure_seed()
    print("LifeLane AI database seeded.")
