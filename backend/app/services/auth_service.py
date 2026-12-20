import hashlib
import hmac
import time
import bcrypt
from datetime import datetime, timedelta
from typing import Optional
from urllib.parse import quote
from jose import JWTError, jwt
from fastapi import Depends, HTTPException, status
from fastapi.security import OAuth2PasswordBearer
from sqlalchemy.orm import Session
from app.config import JWT_SECRET_KEY, JWT_ALGORITHM, ACCESS_TOKEN_EXPIRE_MINUTES, UPLOAD_URL_EXPIRE_SECONDS
from app.database import get_db
from app.models.user import User

oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/api/auth/token")


def sign_upload_url(relative_url: Optional[str]) -> Optional[str]:
    """Attaches a short-lived HMAC signature to /uploads/ URLs so private patient scans require authorization."""
    if not relative_url or not isinstance(relative_url, str):
        return relative_url
    if not relative_url.startswith("/uploads/"):
        return relative_url
    clean_path = relative_url.split("?", 1)[0]
    exp = int(time.time()) + UPLOAD_URL_EXPIRE_SECONDS
    payload = f"{clean_path}:{exp}".encode("utf-8")
    sig = hmac.new(JWT_SECRET_KEY.encode("utf-8"), payload, hashlib.sha256).hexdigest()
    return f"{clean_path}?exp={exp}&sig={quote(sig)}"


def verify_upload_signature(clean_path: str, exp: Optional[int], sig: Optional[str]) -> bool:
    """Verifies a signed /uploads/ URL query signature and expiration."""
    if not exp or not sig or not clean_path.startswith("/uploads/"):
        return False
    if int(time.time()) > int(exp):
        return False
    expected = hmac.new(
        JWT_SECRET_KEY.encode("utf-8"),
        f"{clean_path}:{int(exp)}".encode("utf-8"),
        hashlib.sha256,
    ).hexdigest()
    return hmac.compare_digest(expected, sig)


def decode_user_from_token(token: str, db: Session) -> Optional[User]:
    """Decodes a Bearer JWT and returns the corresponding User or None."""
    try:
        payload = jwt.decode(token, JWT_SECRET_KEY, algorithms=[JWT_ALGORITHM])
        user_id_raw = payload.get("sub")
        if user_id_raw is None:
            return None
        user_id = int(user_id_raw)
    except (JWTError, ValueError, TypeError):
        return None
    return db.query(User).filter(User.id == user_id).first()

def is_legacy_hash(hashed_password: str) -> bool:
    """True for SHA-256 hashes created before the app moved to bcrypt."""
    return len(hashed_password) == 64 and not hashed_password.startswith("$2")


def hash_reset_code(code: str) -> str:
    """Reset codes are stored hashed, so a database leak does not expose usable codes."""
    return hashlib.sha256(code.encode("utf-8")).hexdigest()


def verify_password(plain_password: str, hashed_password: str) -> bool:
    """Verifies password supporting both bcrypt hashes ($2a/$2b/$2y) and legacy SHA-256 hashes."""
    if not plain_password or not hashed_password:
        return False

    if is_legacy_hash(hashed_password):
        salt = "dermavision_salt_123"
        legacy_hash = hashlib.sha256((plain_password + salt).encode("utf-8")).hexdigest()
        return hmac.compare_digest(legacy_hash, hashed_password)

    # Direct bcrypt verification (avoids passlib/bcrypt>=4.1 compatibility bugs)
    try:
        return bcrypt.checkpw(plain_password.encode("utf-8"), hashed_password.encode("utf-8"))
    except Exception:
        return False

def get_password_hash(password: str) -> str:
    """Generates a secure bcrypt password hash."""
    return bcrypt.hashpw(password.encode("utf-8"), bcrypt.gensalt()).decode("utf-8")

def create_access_token(data: dict, expires_delta: Optional[timedelta] = None) -> str:
    """Encodes JWT access token."""
    to_encode = data.copy()
    expire = datetime.utcnow() + (expires_delta or timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES))
    to_encode.update({"exp": expire})
    return jwt.encode(to_encode, JWT_SECRET_KEY, algorithm=JWT_ALGORITHM)

def get_current_user(token: str = Depends(oauth2_scheme), db: Session = Depends(get_db)) -> User:
    """Dependency to retrieve currently authenticated user from Bearer JWT."""
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Could not validate credentials",
        headers={"WWW-Authenticate": "Bearer"},
    )
    user = decode_user_from_token(token, db)
    if user is None:
        raise credentials_exception
    return user

def get_current_admin(current_user: User = Depends(get_current_user)) -> User:
    """Dependency to check admin privileges."""
    if not current_user.is_admin:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Admin privileges required"
        )
    return current_user
