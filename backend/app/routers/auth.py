import uuid
import secrets
import logging
from datetime import datetime, timedelta
from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import OAuth2PasswordRequestForm
from sqlalchemy import func
from sqlalchemy.orm import Session

logger = logging.getLogger(__name__)
RESET_TOKEN_TTL_MINUTES = 30
from app.config import PASSWORD_RESET_ENABLED
from app.database import get_db
from app.models.user import User, PasswordReset
from app.schemas.user import (
    UserCreate, UserLogin, UserResponse, UserUpdate,
    Token, PasswordResetRequest, PasswordResetSubmit
)
from app.services.auth_service import (
    verify_password, get_password_hash, create_access_token, get_current_user,
    hash_reset_code, is_legacy_hash,
)
from app.services.email_service import send_password_reset

router = APIRouter(prefix="/api/auth", tags=["Authentication"])

@router.post("/register", response_model=Token, status_code=status.HTTP_201_CREATED)
def register(user_in: UserCreate, db: Session = Depends(get_db)):
    """Registers a new user and returns JWT token."""
    username_clean = user_in.username.strip()
    email_clean = user_in.email.strip().lower()
    # Check existing username or email case-insensitively
    if db.query(User).filter(
        (func.lower(User.username) == username_clean.lower())
        | (func.lower(User.email) == email_clean)
    ).first():
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Username or email already registered"
        )

    # Generate patient ID; public registration never grants admin privileges
    random_hex = uuid.uuid4().hex[:8].upper()
    patient_id = f"DRM-{random_hex}"
    is_admin = False

    new_user = User(
        username=username_clean,
        email=email_clean,
        password_hash=get_password_hash(user_in.password),
        patient_id=patient_id,
        age=user_in.age or 25,
        skin_type=user_in.skin_type or "Normal",
        hair_type=user_in.hair_type or "Straight",
        gender=user_in.gender or "Not specified",
        medical_history=user_in.medical_history or "",
        is_admin=is_admin,
        email_verified=True,  # Simplified for student project demo
        dark_mode=user_in.dark_mode or False,
        language=user_in.language or "en"
    )
    db.add(new_user)
    db.commit()
    db.refresh(new_user)

    token = create_access_token({"sub": str(new_user.id)})
    return Token(access_token=token, token_type="bearer", user=UserResponse.model_validate(new_user))

def _find_user_by_identifier(db: Session, identifier: str):
    """Finds a user by trimmed, case-insensitive username or email."""
    ident = (identifier or "").strip().lower()
    if not ident:
        return None
    return db.query(User).filter(
        (func.lower(User.username) == ident) | (func.lower(User.email) == ident)
    ).first()

def _authenticate(db: Session, identifier: str, password: str):
    """Returns the user if the password matches, upgrading pre-bcrypt hashes on the way."""
    user = _find_user_by_identifier(db, identifier)
    if not user or not verify_password(password, user.password_hash):
        return None
    if is_legacy_hash(user.password_hash) and len(password.encode("utf-8")) <= 72:
        user.password_hash = get_password_hash(password)
        db.commit()
        db.refresh(user)
    return user

@router.post("/login", response_model=Token)
def login(login_in: UserLogin, db: Session = Depends(get_db)):
    """Authenticates with JSON username_or_email + password."""
    user = _authenticate(db, login_in.username_or_email, login_in.password)
    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect username/email or password"
        )

    token = create_access_token({"sub": str(user.id)})
    return Token(access_token=token, token_type="bearer", user=UserResponse.model_validate(user))

@router.post("/token", response_model=Token)
def login_for_access_token(form_data: OAuth2PasswordRequestForm = Depends(), db: Session = Depends(get_db)):
    """OAuth2 password form endpoint for Swagger UI authorization."""
    user = _authenticate(db, form_data.username, form_data.password)
    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect username or password"
        )

    token = create_access_token({"sub": str(user.id)})
    return Token(access_token=token, token_type="bearer", user=UserResponse.model_validate(user))

@router.get("/me", response_model=UserResponse)
def get_me(current_user: User = Depends(get_current_user)):
    """Returns currently authenticated user profile."""
    return UserResponse.model_validate(current_user)

@router.get("/config")
def auth_config():
    """Tells the login screen which optional features are available."""
    return {"password_reset_enabled": PASSWORD_RESET_ENABLED}

def _require_password_reset() -> None:
    if not PASSWORD_RESET_ENABLED:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Password reset by email is not available on this server.",
        )

@router.post("/forgot-password")
def forgot_password(req: PasswordResetRequest, db: Session = Depends(get_db)):
    _require_password_reset()
    generic_msg = {"message": "If the email is registered, a reset code is on its way. Check your inbox and spam folder."}
    email_clean = req.email.strip().lower()
    user = db.query(User).filter(func.lower(User.email) == email_clean).first()
    if not user:
        return generic_msg

    token = secrets.token_urlsafe(24)
    # Only the newest code stays valid
    db.query(PasswordReset).filter(PasswordReset.email == user.email).delete(synchronize_session=False)
    db.add(PasswordReset(email=user.email, token=hash_reset_code(token), created_at=datetime.utcnow()))
    db.commit()
    try:
        send_password_reset(user.email, token, RESET_TOKEN_TTL_MINUTES)
    except Exception:
        # Same reply either way, so the response does not reveal which emails are registered
        logger.exception("Password reset email failed for user id=%s", user.id)
    return generic_msg

@router.post("/reset-password")
def reset_password(req: PasswordResetSubmit, db: Session = Depends(get_db)):
    _require_password_reset()
    reset_entry = db.query(PasswordReset).filter(
        PasswordReset.token == hash_reset_code(req.token.strip()),
        PasswordReset.used == False
    ).order_by(PasswordReset.created_at.desc()).first()

    if not reset_entry or not reset_entry.created_at or (
        datetime.utcnow() - reset_entry.created_at > timedelta(minutes=RESET_TOKEN_TTL_MINUTES)
    ):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid or expired reset token")

    user = db.query(User).filter(User.email == reset_entry.email).first()
    if not user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")

    user.password_hash = get_password_hash(req.new_password)
    reset_entry.used = True
    db.commit()
    return {"message": "Password updated successfully. You can now log in."}
