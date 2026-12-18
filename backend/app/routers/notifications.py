from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import and_, or_
from sqlalchemy.orm import Query as SqlQuery
from sqlalchemy.orm import Session

from ..constants import ROLE_ADMIN, ROLE_HOSPITAL_ADMIN, ROLE_DOCTOR, ROLE_NURSE
from ..database import get_db
from ..deps import get_current_user
from ..models import Notification, User
from ..serializers import notification_public

router = APIRouter(prefix="/notifications", tags=["Notifications"])


def _scope(db: Session, user: User) -> SqlQuery:
    query = db.query(Notification)
    if user.role == ROLE_ADMIN:
        return query
    conditions = [
        Notification.user_id == user.id,
        and_(
            Notification.role_target == user.role,
            or_(Notification.hospital_id.is_(None), Notification.hospital_id == user.hospital_id),
        ),
    ]
    if user.hospital_id:
        conditions.append(
            and_(
                Notification.hospital_id == user.hospital_id,
                Notification.role_target.in_([ROLE_HOSPITAL_ADMIN, ROLE_DOCTOR, ROLE_NURSE]),
            )
        )
    return query.filter(or_(*conditions))


@router.get("")
def list_notifications(
    unread_only: bool = Query(default=False),
    limit: int = Query(default=50, ge=1, le=200),
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    query = _scope(db, user)
    if unread_only:
        query = query.filter(Notification.is_read.is_(False))
    notifications = query.order_by(Notification.created_at.desc()).limit(limit).all()
    unread = _scope(db, user).filter(Notification.is_read.is_(False)).count()
    return {"items": [notification_public(item) for item in notifications], "unread": unread}


@router.post("/{notification_id}/read")
def mark_read(
    notification_id: int,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    notification = _scope(db, user).filter(Notification.id == notification_id).first()
    if notification is None:
        raise HTTPException(status_code=404, detail="Notification not found")
    notification.is_read = True
    db.commit()
    return notification_public(notification)


@router.post("/read-all")
def mark_all_read(
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    updated = _scope(db, user).filter(Notification.is_read.is_(False)).update(
        {Notification.is_read: True}, synchronize_session=False
    )
    db.commit()
    return {"updated": updated, "unread": 0}
