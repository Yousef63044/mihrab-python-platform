"""نقطة تشغيل تطبيق «مِحراب بايثون»."""
from __future__ import annotations

from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles

from .config import APP_NAME, APP_TAGLINE, SEED_ON_START, WEB_DIR
from .db import init_db
from .routers import auth, content, progress


@asynccontextmanager
async def lifespan(app: FastAPI):
    init_db()
    if SEED_ON_START:
        from .seed.seed import seed_if_empty

        seed_if_empty()
    yield


app = FastAPI(title=APP_NAME, description=APP_TAGLINE, version="1.0.0", lifespan=lifespan)

app.include_router(auth.router)
app.include_router(content.router)
app.include_router(progress.router)


@app.get("/api")
def api_index():
    return {
        "app": APP_NAME,
        "tagline": APP_TAGLINE,
        "docs": "/docs",
        "routes": [
            "POST /api/auth/signup",
            "POST /api/auth/login",
            "GET  /api/auth/me",
            "GET  /api/courses",
            "GET  /api/courses/{slug}",
            "GET  /api/lessons/{id}",
            "POST /api/exercises/{id}/answer",
            "POST /api/lessons/{id}/complete",
            "GET  /api/progress/summary",
            "GET  /api/progress/next",
            "POST /api/playground/run",
            "GET  /api/health",
        ],
    }


@app.exception_handler(404)
async def not_found(request, exc):
    if request.url.path.startswith("/api"):
        return JSONResponse({"detail": getattr(exc, "detail", "غير موجود")}, status_code=404)
    index = WEB_DIR / "index.html"
    if index.exists():
        return JSONResponse({"detail": "غير موجود"}, status_code=404)
    return JSONResponse({"detail": "غير موجود"}, status_code=404)


app.mount("/", StaticFiles(directory=WEB_DIR, html=True), name="web")
