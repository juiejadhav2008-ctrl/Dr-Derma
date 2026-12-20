import time
import threading
import logging
from collections import defaultdict, deque
from fastapi import FastAPI, Depends, HTTPException, Header, Query, Request, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse, Response
from sqlalchemy.orm import Session
from app.config import (
    ALLOWED_ORIGINS,
    ENVIRONMENT,
    DEBUG,
    RATE_LIMIT_ENABLED,
    AUTH_RATE_LIMIT_PER_MIN,
    SCAN_RATE_LIMIT_PER_MIN,
    API_RATE_LIMIT_PER_MIN,
)

logger = logging.getLogger(__name__)

_RATE_LOCK = threading.Lock()
_RATE_BUCKETS: dict[tuple[str, str], deque[float]] = defaultdict(deque)


def reset_rate_limits() -> None:
    """Clears in-memory rate-limit buckets (used by automated test suites)."""
    with _RATE_LOCK:
        _RATE_BUCKETS.clear()
from app.database import get_db, init_db
from app.models.scan import Scan, SkinAnalysis
from app.services.auth_service import verify_upload_signature, decode_user_from_token
from app.services.storage_service import content_type_for, media_key, read_media
from app.routers import (
    auth_router,
    users_router,
    scans_router,
    recommendations_router,
    chatbot_router,
    reports_router,
    admin_router,
)

# Initialize database tables
init_db()

app = FastAPI(
    title="Dr.Derma - Intelligent AI Skin & Hair Analysis API",
    description="RESTful API for intelligent AI multi-angle skin and hair biomarker analysis, personalized routines, and chatbot.",
    version="2.0.0",
    docs_url="/docs" if (DEBUG or ENVIRONMENT != "production") else None,
    redoc_url="/redoc" if (DEBUG or ENVIRONMENT != "production") else None,
)

# Configure CORS for restricted frontend origins
app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type"],
)


@app.middleware("http")
async def add_security_and_rate_limit(request: Request, call_next):
    path = request.url.path
    if RATE_LIMIT_ENABLED and path.startswith("/api/") and path != "/api/health":
        client_ip = (request.headers.get("x-forwarded-for") or "").split(",")[0].strip() or (
            request.client.host if request.client else "unknown"
        )
        if path.startswith("/api/auth/"):
            scope, limit = "auth", AUTH_RATE_LIMIT_PER_MIN
        elif path.startswith("/api/scans/analyze") or path.startswith("/api/scans/mock"):
            scope, limit = "scan", SCAN_RATE_LIMIT_PER_MIN
        else:
            scope, limit = "api", API_RATE_LIMIT_PER_MIN

        if limit > 0:
            now = time.monotonic()
            cutoff = now - 60.0
            key = (client_ip, scope)
            with _RATE_LOCK:
                bucket = _RATE_BUCKETS[key]
                while bucket and bucket[0] <= cutoff:
                    bucket.popleft()
                if len(bucket) >= limit:
                    retry_after = max(1, int(60.0 - (now - bucket[0])) + 1)
                    return JSONResponse(
                        status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                        content={"detail": "Too many requests. Please slow down and try again shortly."},
                        headers={"Retry-After": str(retry_after)},
                    )
                bucket.append(now)

    response = await call_next(request)
    response.headers.setdefault("X-Content-Type-Options", "nosniff")
    response.headers.setdefault("X-Frame-Options", "SAMEORIGIN")
    response.headers.setdefault("Referrer-Policy", "strict-origin-when-cross-origin")
    if ENVIRONMENT == "production":
        response.headers.setdefault("Strict-Transport-Security", "max-age=31536000; includeSubDomains")
    return response


@app.exception_handler(Exception)
async def unhandled_exception_handler(request: Request, exc: Exception):
    logger.exception("Unhandled exception on %s %s", request.method, request.url.path)
    return JSONResponse(
        status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
        content={"detail": "Internal server error"},
    )


@app.get("/uploads/{file_path:path}", tags=["Media"])
def serve_protected_upload(
    file_path: str,
    exp: int | None = Query(default=None),
    sig: str | None = Query(default=None),
    authorization: str | None = Header(default=None),
    db: Session = Depends(get_db),
):
    """Serves uploaded scan, heatmap, and profile images only with a valid signed URL or owner/admin JWT."""
    key = media_key(f"/uploads/{file_path}")
    if key is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="File not found")

    clean_rel = f"/uploads/{key}"
    authorized = verify_upload_signature(clean_rel, exp, sig)

    if not authorized and authorization and authorization.lower().startswith("bearer "):
        token = authorization.split(" ", 1)[1].strip()
        user = decode_user_from_token(token, db)
        if user is not None:
            if user.is_admin:
                authorized = True
            elif f"/uploads/scans/{user.patient_id}/" in clean_rel or user.profile_picture == clean_rel:
                authorized = True
            else:
                owns_scan = (
                    db.query(Scan)
                    .outerjoin(SkinAnalysis, SkinAnalysis.scan_id == Scan.id)
                    .filter(
                        Scan.user_id == user.id,
                        (
                            (Scan.image_front == clean_rel)
                            | (Scan.image_left == clean_rel)
                            | (Scan.image_right == clean_rel)
                            | (Scan.image_hairline == clean_rel)
                            | (Scan.image_top_scalp == clean_rel)
                            | (SkinAnalysis.heatmap_data == clean_rel)
                        ),
                    )
                    .first()
                )
                if owns_scan is not None:
                    authorized = True
                else:
                    raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not authorized to access this file")

    if not authorized:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Authentication required for patient media")

    data = read_media(clean_rel)
    if data is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="File not found")

    # "private" keeps patient images out of shared caches such as a CDN
    return Response(content=data, media_type=content_type_for(key), headers={"Cache-Control": "private, max-age=3600"})

# Include Routers
app.include_router(auth_router)
app.include_router(users_router)
app.include_router(scans_router)
app.include_router(recommendations_router)
app.include_router(chatbot_router)
app.include_router(reports_router)
app.include_router(admin_router)

@app.get("/api/health", tags=["Health"])
def health_check():
    return {
        "status": "healthy",
        "service": "Dr.Derma Backend",
        "version": "2.0.0"
    }
