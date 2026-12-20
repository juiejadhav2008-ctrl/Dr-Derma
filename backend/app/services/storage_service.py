import io
import json
import logging
import shutil
import uuid
import cv2
import numpy as np
from PIL import Image, ImageOps, UnidentifiedImageError
from pathlib import Path
from typing import Any, Dict, Iterable, Optional, Set, Tuple
from app.config import MEDIA_BACKEND, UPLOADS_DIR
from app.database import SessionLocal
from app.models.media import MediaFile

logger = logging.getLogger(__name__)
_USE_DB = MEDIA_BACKEND == "database"
_CONTENT_TYPES = {".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png", ".webp": "image/webp", ".json": "application/json"}

ALLOWED_IMAGE_MIME_TYPES = {"image/jpeg", "image/jpg", "image/png", "image/webp"}
ALLOWED_PIL_FORMATS = {"JPEG", "PNG", "WEBP"}
MAX_IMAGE_BYTES = 10 * 1024 * 1024  # 10 MB
MIN_IMAGE_DIM = 64
MAX_IMAGE_DIM = 6000


# --- Storage backend: every file is addressed by a key such as "scans/DRM-X/scan_1/front.jpg" ---

def media_key(relative_url: Optional[str]) -> Optional[str]:
    """Turns an /uploads/... URL into a storage key, rejecting anything that escapes the uploads root."""
    if not isinstance(relative_url, str) or not relative_url.startswith("/uploads/"):
        return None
    clean = relative_url.split("?", 1)[0][len("/uploads/"):]
    try:
        root = UPLOADS_DIR.resolve()
        target = (UPLOADS_DIR / clean).resolve()
        if target == root or not target.is_relative_to(root):
            return None
        return target.relative_to(root).as_posix()
    except (OSError, ValueError):
        return None


def content_type_for(key: str) -> str:
    return _CONTENT_TYPES.get(Path(key).suffix.lower(), "application/octet-stream")


def _write(key: str, data: bytes) -> str:
    url = f"/uploads/{key}"
    if media_key(url) != key:
        raise ValueError("Invalid media path outside the uploads root.")
    if _USE_DB:
        with SessionLocal.begin() as db:
            db.merge(MediaFile(path=key, content_type=content_type_for(key), data=data))
    else:
        target = UPLOADS_DIR / key
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_bytes(data)
    return url


def read_media(relative_url: Optional[str]) -> Optional[bytes]:
    """Returns the stored bytes, or None if the file is missing or the path is invalid."""
    key = media_key(relative_url)
    if key is None:
        return None
    if _USE_DB:
        with SessionLocal() as db:
            return db.query(MediaFile.data).filter(MediaFile.path == key).scalar()
    target = UPLOADS_DIR / key
    return target.read_bytes() if target.is_file() else None


def existing_media(urls: Iterable[Optional[str]]) -> Set[str]:
    """Returns the subset of URLs that are available, using a single query in database mode."""
    urls = list(urls)
    found = {u for u in urls if isinstance(u, str) and u.startswith("data:")}
    keyed = {u: k for u in urls if (k := media_key(u)) is not None}
    if not keyed:
        return found
    if _USE_DB:
        with SessionLocal() as db:
            present = {p for (p,) in db.query(MediaFile.path).filter(MediaFile.path.in_(set(keyed.values())))}
        return found | {u for u, k in keyed.items() if k in present}
    return found | {u for u, k in keyed.items() if (UPLOADS_DIR / k).is_file()}


def validate_image_upload(file_bytes: bytes, content_type: Optional[str] = None) -> Tuple[int, int]:
    """
    Validates uploaded image bytes for size, MIME type, binary format, and dimensions.
    Raises ValueError on invalid uploads before any file is written to disk.
    """
    if not file_bytes:
        raise ValueError("Empty image upload is not allowed.")
    if len(file_bytes) > MAX_IMAGE_BYTES:
        raise ValueError(f"Image exceeds maximum allowed size of {MAX_IMAGE_BYTES // (1024 * 1024)} MB.")
    if content_type:
        mime = content_type.split(";")[0].strip().lower()
        if mime not in ALLOWED_IMAGE_MIME_TYPES:
            raise ValueError(f"Unsupported image MIME type '{mime}'. Allowed: JPEG, PNG, WEBP.")

    try:
        with Image.open(io.BytesIO(file_bytes)) as img:
            fmt = (img.format or "").upper()
            if fmt not in ALLOWED_PIL_FORMATS:
                raise ValueError(f"Unsupported image format '{fmt or 'unknown'}'. Allowed: JPEG, PNG, WEBP.")
            img.verify()

        with Image.open(io.BytesIO(file_bytes)) as img:
            width, height = img.size
    except ValueError:
        raise
    except (UnidentifiedImageError, Exception) as exc:
        raise ValueError("Corrupted or unreadable image file.") from exc

    if width < MIN_IMAGE_DIM or height < MIN_IMAGE_DIM:
        raise ValueError(f"Image dimensions too small ({width}x{height}). Minimum is {MIN_IMAGE_DIM}x{MIN_IMAGE_DIM}.")
    if width > MAX_IMAGE_DIM or height > MAX_IMAGE_DIM:
        raise ValueError(f"Image dimensions too large ({width}x{height}). Maximum is {MAX_IMAGE_DIM}x{MAX_IMAGE_DIM}.")
    return width, height


def save_image_bytes(
    file_bytes: bytes,
    subfolder: str = "scans",
    prefix: str = "img",
    content_type: Optional[str] = None,
) -> str:
    """
    Validates and stores image bytes, standardizing to JPEG format.
    Raises ValueError if image validation fails (never writes invalid raw bytes).
    """
    validate_image_upload(file_bytes, content_type=content_type)

    out = io.BytesIO()
    with Image.open(io.BytesIO(file_bytes)) as raw_img:
        transposed = ImageOps.exif_transpose(raw_img)
        img = transposed.convert("RGB")
        img.thumbnail((1280, 1280))
        img.save(out, "JPEG", quality=88, optimize=True)
    return _write(f"{subfolder}/{prefix}_{uuid.uuid4().hex[:10]}.jpg", out.getvalue())


def delete_uploaded_file(relative_url: Optional[str]) -> None:
    """Best-effort removal of one stored file."""
    key = media_key(relative_url)
    if key is None:
        return
    try:
        if _USE_DB:
            with SessionLocal.begin() as db:
                db.query(MediaFile).filter(MediaFile.path == key).delete(synchronize_session=False)
            return
        target = UPLOADS_DIR / key
        target.unlink(missing_ok=True)
        if target.parent.name.startswith("scan_"):
            try:
                target.parent.rmdir()  # Only removes if now empty
            except OSError:
                pass
    except Exception:
        logger.exception("Could not delete stored media")


def upload_file_exists(relative_url: Optional[str]) -> bool:
    """Returns True for inline data URIs or existing stored files."""
    return bool(existing_media([relative_url]))


def load_cv2_image_from_path(relative_url: Optional[str]):
    """Loads a stored image as an OpenCV BGR array."""
    data = read_media(relative_url)
    if not data:
        return None
    return cv2.imdecode(np.frombuffer(data, dtype=np.uint8), cv2.IMREAD_COLOR)


def cv2_to_file(img: np.ndarray, subfolder: str = "heatmaps", prefix: str = "overlay") -> str:
    """Encodes an OpenCV image as JPEG, stores it and returns its relative URL."""
    if img is None:
        return ""
    ok, buf = cv2.imencode(".jpg", img, [cv2.IMWRITE_JPEG_QUALITY, 85])
    if not ok:
        raise ValueError("Could not encode image.")
    return _write(f"{subfolder}/{prefix}_{uuid.uuid4().hex[:10]}.jpg", buf.tobytes())


def save_scan_metadata(subfolder: str, filename: str, payload: Dict[str, Any]) -> str:
    """Stores scan-scoped JSON metadata next to the scan images and returns its relative URL."""
    return _write(f"{subfolder}/{filename}", json.dumps(payload, indent=2).encode("utf-8"))


def load_scan_metadata(reference_image_url: Optional[str], filename: str = "multi_angle_analysis.json") -> Optional[Dict[str, Any]]:
    """Loads the JSON metadata stored next to a scan image, if present."""
    key = media_key(reference_image_url)
    if key is None or "/" not in key:
        return None
    data = read_media(f"/uploads/{key.rsplit('/', 1)[0]}/{filename}")
    try:
        return json.loads(data) if data else None
    except ValueError:
        return None


def safe_patient_dir_name(patient_id: Optional[str], fallback_user_id: Optional[int] = None) -> str:
    raw = patient_id or (f"user_{fallback_user_id}" if fallback_user_id is not None else "unknown")
    return "".join(c if c.isalnum() or c in ("-", "_") else "_" for c in raw)


def delete_scan_directory(patient_id: Optional[str], fallback_user_id: Optional[int] = None, scan_id: Optional[int] = None) -> None:
    """Best-effort removal of one scan's files, or all of a patient's scans when scan_id is None."""
    patient_key = f"scans/{safe_patient_dir_name(patient_id, fallback_user_id)}"
    target_key = f"{patient_key}/scan_{scan_id}" if scan_id is not None else patient_key
    try:
        if _USE_DB:
            with SessionLocal.begin() as db:
                db.query(MediaFile).filter(
                    MediaFile.path.startswith(target_key + "/", autoescape=True)
                ).delete(synchronize_session=False)
            return
        target = UPLOADS_DIR / target_key
        if target.is_dir():
            shutil.rmtree(target)
        patient_dir = UPLOADS_DIR / patient_key
        if scan_id is not None and patient_dir.is_dir():
            try:
                patient_dir.rmdir()  # Only removes if now empty
            except OSError:
                pass
    except Exception:
        logger.exception("Could not delete stored scan directory")
