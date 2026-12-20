import os
import logging
from pathlib import Path
from dotenv import load_dotenv

# Configure application-wide logging without exposing secrets
logging.basicConfig(
    level=os.getenv("LOG_LEVEL", "INFO").upper(),
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
)
logger = logging.getLogger(__name__)

# Base backend directory
BACKEND_DIR = Path(__file__).resolve().parent.parent
ROOT_DIR = BACKEND_DIR.parent

# Load environment variables (.env in root or backend)
load_dotenv(ROOT_DIR / ".env")
load_dotenv(BACKEND_DIR / ".env")

# Vercel sets VERCEL=1. Its functions have a read-only, non-persistent disk.
IS_VERCEL = bool(os.getenv("VERCEL", "").strip())
ENVIRONMENT = (os.getenv("ENVIRONMENT") or ("production" if IS_VERCEL else "development")).strip().lower()
DEBUG = os.getenv("DEBUG", "false").strip().lower() in ("1", "true", "yes")

# Database: SQLite in the project root for local development, Postgres in production
DB_PATH = ROOT_DIR / "dermavision.db"


def normalize_database_url(url: str) -> str:
    """Maps the postgres:// URLs issued by hosting providers to SQLAlchemy's psycopg 3 driver."""
    for prefix in ("postgres://", "postgresql://"):
        if url.startswith(prefix):
            return "postgresql+psycopg://" + url[len(prefix):]
    return url


_env_database_url = (os.getenv("DATABASE_URL") or os.getenv("POSTGRES_URL") or "").strip()
if not _env_database_url and ENVIRONMENT == "production":
    raise RuntimeError("DATABASE_URL is required in production. Set it to your Postgres connection string.")
DATABASE_URL = normalize_database_url(_env_database_url or f"sqlite:///{DB_PATH.as_posix()}")
IS_SQLITE = DATABASE_URL.startswith("sqlite")
if IS_VERCEL and IS_SQLITE:
    raise RuntimeError("SQLite data is lost between requests on Vercel. Set DATABASE_URL to a Postgres database.")

# Secret Key for JWT (strictly required via environment variables; no ephemeral fallback)
_PLACEHOLDER_PREFIXES = ("CHANGE_ME", "YOUR_", "REPLACE_", "DEV_SECRET", "INSECURE")
_env_jwt_secret = (os.getenv("JWT_SECRET_KEY") or os.getenv("JWT_SECRET") or "").strip()
if (
    not _env_jwt_secret
    or len(_env_jwt_secret) < 32
    or any(_env_jwt_secret.upper().startswith(prefix) for prefix in _PLACEHOLDER_PREFIXES)
):
    raise RuntimeError(
        "JWT_SECRET_KEY is missing, a placeholder, or shorter than 32 characters. "
        "Configure a strong random JWT_SECRET_KEY in .env or environment variables before starting the backend."
    )
JWT_SECRET_KEY = _env_jwt_secret

JWT_ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = 60 * 24 * 7  # 7 days
UPLOAD_URL_EXPIRE_SECONDS = int(os.getenv("UPLOAD_URL_EXPIRE_SECONDS", str(60 * 60)))  # 1 hour

# Sliding-window API rate limits (requests per 60s per client IP)
RATE_LIMIT_ENABLED = os.getenv("RATE_LIMIT_ENABLED", "true").strip().lower() in ("1", "true", "yes")
AUTH_RATE_LIMIT_PER_MIN = int(os.getenv("AUTH_RATE_LIMIT_PER_MIN", "30"))
SCAN_RATE_LIMIT_PER_MIN = int(os.getenv("SCAN_RATE_LIMIT_PER_MIN", "20"))
API_RATE_LIMIT_PER_MIN = int(os.getenv("API_RATE_LIMIT_PER_MIN", "180"))

# Allowed CORS origins (wildcard '*' rejected when credentials are enabled)
_raw_origins = os.getenv("CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173")
ALLOWED_ORIGINS = [o.strip() for o in _raw_origins.split(",") if o.strip() and o.strip() != "*"]
if not ALLOWED_ORIGINS:
    ALLOWED_ORIGINS = ["http://localhost:5173", "http://127.0.0.1:5173"]

# Patient media: "disk" (backend/uploads) or "database" (media_files table, needed on Vercel)
MEDIA_BACKEND = (os.getenv("MEDIA_BACKEND") or ("database" if IS_VERCEL else "disk")).strip().lower()
if MEDIA_BACKEND not in ("disk", "database"):
    raise RuntimeError("MEDIA_BACKEND must be 'disk' or 'database'.")
if MEDIA_BACKEND == "database" and IS_SQLITE:
    # Media is written while a scan transaction is open; SQLite allows only one writer at a time.
    raise RuntimeError("MEDIA_BACKEND=database requires a Postgres DATABASE_URL.")
if MEDIA_BACKEND == "disk" and IS_VERCEL:
    raise RuntimeError("Files written to disk are lost on Vercel. Set MEDIA_BACKEND=database.")

UPLOADS_DIR = BACKEND_DIR / "uploads"
if MEDIA_BACKEND == "disk":
    for _sub in ("scans", "heatmaps", "profiles"):
        (UPLOADS_DIR / _sub).mkdir(parents=True, exist_ok=True)

# Outgoing email for password resets. The feature is switched off until this is configured.
SMTP_HOST = os.getenv("SMTP_HOST", "").strip()
SMTP_PORT = int(os.getenv("SMTP_PORT") or "587")
SMTP_USERNAME = os.getenv("SMTP_USERNAME", "").strip()
SMTP_PASSWORD = os.getenv("SMTP_PASSWORD", "").strip()
SMTP_FROM = os.getenv("SMTP_FROM", "").strip() or SMTP_USERNAME
PASSWORD_RESET_ENABLED = bool(SMTP_HOST and SMTP_FROM)

# Groq API configuration
GROQ_API_KEY = os.getenv("GROQ_API_KEY", "").strip()
GROQ_MODEL = os.getenv("GROQ_MODEL", "llama-3.3-70b-versatile").strip()
