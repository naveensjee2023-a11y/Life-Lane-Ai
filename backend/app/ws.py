from __future__ import annotations

import json
from datetime import datetime, timezone

from fastapi import APIRouter, Query, WebSocket, WebSocketDisconnect
from fastapi.encoders import jsonable_encoder

from .database import SessionLocal
from .models import User
from .security import decode_access_token

router = APIRouter()


class ConnectionManager:
    def __init__(self) -> None:
        self.connections: dict[WebSocket, dict] = {}

    async def connect(self, websocket: WebSocket, user: User) -> None:
        await websocket.accept()
        self.connections[websocket] = {
            "user_id": user.id,
            "role": user.role,
            "hospital_id": user.hospital_id,
            "name": user.full_name,
        }

    def disconnect(self, websocket: WebSocket) -> None:
        self.connections.pop(websocket, None)

    async def send_personal(self, websocket: WebSocket, event: str, data: dict | None = None) -> None:
        await websocket.send_text(json.dumps({"type": event, "data": jsonable_encoder(data or {})}))

    async def broadcast(self, event: str, data: dict | None = None) -> None:
        payload = json.dumps(
            {
                "type": event,
                "data": jsonable_encoder(data or {}),
                "sent_at": datetime.now(timezone.utc).isoformat(),
            }
        )
        dead: list[WebSocket] = []
        for websocket in list(self.connections):
            try:
                await websocket.send_text(payload)
            except Exception:
                dead.append(websocket)
        for websocket in dead:
            self.disconnect(websocket)


manager = ConnectionManager()


@router.websocket("/ws")
async def websocket_endpoint(websocket: WebSocket, token: str = Query(default="")):
    try:
        payload = decode_access_token(token)
        user_id = int(payload.get("sub", "0"))
        db = SessionLocal()
        try:
            user = db.get(User, user_id)
            if user is None or not user.is_active:
                await websocket.close(code=1008)
                return
            await manager.connect(websocket, user)
        finally:
            db.close()
    except Exception:
        await websocket.close(code=1008)
        return

    try:
        await manager.send_personal(websocket, "connected", {"role": user.role})
        while True:
            message = await websocket.receive_text()
            if message == "ping":
                await websocket.send_text(json.dumps({"type": "pong"}))
    except WebSocketDisconnect:
        manager.disconnect(websocket)
    except Exception:
        manager.disconnect(websocket)
