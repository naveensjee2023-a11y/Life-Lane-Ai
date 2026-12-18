from typing import Literal

from pydantic import BaseModel, Field, field_validator

Severity = Literal["low", "moderate", "high", "critical"]


class LoginRequest(BaseModel):
    email: str
    password: str


class PatientInput(BaseModel):
    name: str = Field(min_length=2, max_length=160)
    age: int = Field(ge=0, le=130)
    gender: str = Field(min_length=1, max_length=24)
    condition: str = Field(min_length=2, max_length=300)
    blood_group: str | None = Field(default=None, max_length=8)
    contact: str | None = Field(default=None, max_length=40)
    notes: str | None = Field(default=None, max_length=2000)


class StartTripRequest(BaseModel):
    hospital_id: int
    severity: Severity
    patient: PatientInput
    clinical_notes: str | None = Field(default=None, max_length=2000)


class AmbulanceCreateRequest(BaseModel):
    vehicle_number: str = Field(min_length=3, max_length=32)
    code: str | None = Field(default=None, max_length=32)
    base_hospital_id: int | None = None
    lat: float = 13.052
    lng: float = 80.248


class LocationUpdateRequest(BaseModel):
    lat: float = Field(ge=-90, le=90)
    lng: float = Field(ge=-180, le=180)
    speed_kmph: float = Field(default=0, ge=0, le=240)


class SimulateMoveRequest(BaseModel):
    progress: float = Field(default=0.18, gt=0, le=0.6)


class AssignStaffRequest(BaseModel):
    doctor_id: int | None = None
    nurse_id: int | None = None


class DoctorResponseRequest(BaseModel):
    accept: bool


class PrepUpdateRequest(BaseModel):
    status: Literal["pending", "preparing", "ready"]
    note: str | None = Field(default=None, max_length=500)


class HandoverRequest(BaseModel):
    notes: str | None = Field(default=None, max_length=2000)


class AlertAcknowledgeRequest(BaseModel):
    status: Literal["acknowledged", "cleared"] = "acknowledged"


class ClearanceRequest(BaseModel):
    status: Literal["pending", "cleared"]


class ResourceUpdateRequest(BaseModel):
    icu_total: int | None = Field(default=None, ge=0)
    icu_available: int | None = Field(default=None, ge=0)
    er_total: int | None = Field(default=None, ge=0)
    er_available: int | None = Field(default=None, ge=0)
    ventilator_total: int | None = Field(default=None, ge=0)
    ventilator_available: int | None = Field(default=None, ge=0)
    blood_units: int | None = Field(default=None, ge=0)

    @field_validator("icu_available")
    @classmethod
    def validate_icu(cls, value: int | None) -> int | None:
        return value


class StaffCreateRequest(BaseModel):
    email: str
    full_name: str = Field(min_length=2, max_length=160)
    password: str = Field(min_length=8, max_length=128)
    role: Literal["doctor", "nurse"]
    department: str = Field(min_length=2, max_length=100)
    specialization: str | None = Field(default=None, max_length=120)
    phone: str | None = Field(default=None, max_length=32)


class StaffAvailabilityRequest(BaseModel):
    status: Literal["available", "busy", "off_duty"]
    note: str | None = Field(default=None, max_length=240)


class HospitalProfileUpdateRequest(BaseModel):
    name: str | None = Field(default=None, min_length=2, max_length=180)
    address: str | None = Field(default=None, min_length=3, max_length=300)
    city: str | None = Field(default=None, min_length=2, max_length=100)
    phone: str | None = Field(default=None, max_length=32)
    email: str | None = Field(default=None, max_length=255)


class UserAdminUpdateRequest(BaseModel):
    role: Literal["admin", "driver", "traffic", "hospital_admin", "doctor", "nurse"] | None = None
    is_active: bool | None = None
    hospital_id: int | None = None
