ROLE_ADMIN = "admin"
ROLE_DRIVER = "driver"
ROLE_TRAFFIC = "traffic"
ROLE_HOSPITAL_ADMIN = "hospital_admin"
ROLE_DOCTOR = "doctor"
ROLE_NURSE = "nurse"

USER_ROLES = (
    ROLE_ADMIN,
    ROLE_DRIVER,
    ROLE_TRAFFIC,
    ROLE_HOSPITAL_ADMIN,
    ROLE_DOCTOR,
    ROLE_NURSE,
)

HOSPITAL_ROLES = (ROLE_HOSPITAL_ADMIN, ROLE_DOCTOR, ROLE_NURSE)

TRIP_ACTIVE = "active"
TRIP_ARRIVED = "arrived"
TRIP_COMPLETED = "completed"
TRIP_CANCELLED = "cancelled"

SEVERITIES = ("low", "moderate", "high", "critical")

CLEARANCE_PENDING = "pending"
CLEARANCE_ADVANCE = "advance_sent"
CLEARANCE_URGENT = "urgent_sent"
CLEARANCE_CLEARED = "cleared"

PREP_PENDING = "pending"
PREP_PREPARING = "preparing"
PREP_READY = "ready"
