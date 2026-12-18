from __future__ import annotations

from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse

from .config import BASE_DIR, settings
from .routers import admin, ambulances, auth, hospitals, notifications, traffic, trips
from .seed import ensure_seed
from .ws import router as websocket_router

FRONTEND_DIST = BASE_DIR.parent / "frontend" / "dist"


@asynccontextmanager
async def lifespan(_app: FastAPI):
    ensure_seed()
    yield


app = FastAPI(
    title="LifeLane AI API",
    description="Smart ambulance traffic clearance and hospital emergency coordination system.",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

for router in (
    auth.router,
    hospitals.router,
    ambulances.router,
    trips.router,
    traffic.router,
    notifications.router,
    admin.router,
):
    app.include_router(router, prefix=settings.api_prefix)

app.include_router(websocket_router)


@app.get("/api/health", tags=["System"])
def health():
    return {"status": "ok", "service": settings.app_name, "version": app.version}


@app.get("/{full_path:path}", include_in_schema=False)
def serve_frontend(full_path: str):
    if full_path.startswith(("api/", "ws", "docs", "redoc", "openapi.json")):
        return JSONResponse({"detail": "Not found"}, status_code=404)
    candidate = (FRONTEND_DIST / full_path).resolve()
    if candidate.is_file() and str(candidate).startswith(str(FRONTEND_DIST.resolve())):
        return FileResponse(candidate)
    index = FRONTEND_DIST / "index.html"
    if index.exists():
        return FileResponse(index)
    return JSONResponse(
        {
            "message": "LifeLane AI API is running. Build the frontend with `npm run build` in frontend/ or run the Vite dev server.",
            "docs": "/docs",
        }
    )
