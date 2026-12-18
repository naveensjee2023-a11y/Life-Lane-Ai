from collections.abc import Callable

import jwt
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from .constants import ROLE_ADMIN, ROLE_DRIVER, ROLE_HOSPITAL_ADMIN
from .database import get_db
from .models import EmergencyTrip, User
from .security import decode_access_token

bearer = HTTPBearer(auto_error=False)


def get_current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer),
    db: Session = Depends(get_db),
) -> User:
    if credentials is None:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Authentication required")
    try:
        payload = decode_access_token(credentials.credentials)
        user_id = int(payload.get("sub", "0"))
    except (jwt.PyJWTError, ValueError):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid or expired token")
    user = db.get(User, user_id)
    if user is None or not user.is_active:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="User is inactive or missing")
    return user


def require_roles(*roles: str) -> Callable:
    def dependency(user: User = Depends(get_current_user)) -> User:
        if user.role not in roles:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="You do not have permission for this action")
        return user

    return dependency


def ensure_hospital_access(user: User, hospital_id: int) -> None:
    if user.role == ROLE_ADMIN:
        return
    if user.role not in (ROLE_HOSPITAL_ADMIN, "doctor", "nurse") or user.hospital_id != hospital_id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="You can only access your own hospital")


def ensure_trip_access(user: User, trip: EmergencyTrip) -> None:
    if user.role == ROLE_ADMIN:
        return
    if user.role == ROLE_DRIVER:
        if trip.ambulance.driver_id != user.id:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="This trip belongs to another driver")
        return
    if user.role == "traffic":
        return
    if user.role in (ROLE_HOSPITAL_ADMIN, "doctor", "nurse") and trip.hospital_id == user.hospital_id:
        return
    raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="You do not have access to this trip")
