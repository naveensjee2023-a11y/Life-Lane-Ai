from __future__ import annotations

import json

from sqlalchemy.orm import Session

from ..models import AuditLog, Notification, User


def create_notification(
    db: Session,
    *,
    title: str,
    message: str,
    severity: str = "info",
    user_id: int | None = None,
    role_target: str | None = None,
    hospital_id: int | None = None,
    trip_id: int | None = None,
) -> Notification:
    notification = Notification(
        user_id=user_id,
        role_target=role_target,
        hospital_id=hospital_id,
        trip_id=trip_id,
        title=title,
        message=message,
        severity=severity,
    )
    db.add(notification)
    return notification


def notify_roles(
    db: Session,
    roles: list[str],
    *,
    title: str,
    message: str,
    severity: str = "info",
    hospital_id: int | None = None,
    trip_id: int | None = None,
) -> list[Notification]:
    output = []
    for role in roles:
        output.append(
            create_notification(
                db,
                title=title,
                message=message,
                severity=severity,
                role_target=role,
                hospital_id=hospital_id,
                trip_id=trip_id,
            )
        )
    return output


def notify_hospital_staff(
    db: Session,
    hospital_id: int,
    staff_role: str,
    *,
    title: str,
    message: str,
    severity: str = "info",
    trip_id: int | None = None,
) -> list[Notification]:
    users = (
        db.query(User)
        .filter(User.hospital_id == hospital_id, User.role == staff_role, User.is_active.is_(True))
        .all()
    )
    return [
        create_notification(
            db,
            title=title,
            message=message,
            severity=severity,
            user_id=user.id,
            hospital_id=hospital_id,
            trip_id=trip_id,
        )
        for user in users
    ]


def audit(db: Session, user: User | None, action: str, entity: str, entity_id: int | None = None, detail: dict | None = None) -> None:
    db.add(
        AuditLog(
            user_id=user.id if user else None,
            action=action,
            entity=entity,
            entity_id=entity_id,
            detail=json.dumps(detail) if detail else None,
        )
    )
