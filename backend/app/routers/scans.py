import json
import logging
import time
import numpy as np
import cv2
from datetime import datetime
from typing import List, Optional, Dict, Set
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Form, status
from sqlalchemy.orm import Session, joinedload
from app.config import ENVIRONMENT, DEBUG
from app.database import get_db
from app.models.user import User
from app.models.scan import Scan, SkinAnalysis, HairAnalysis
from app.models.recommendation import Recommendation
from app.schemas.scan import ScanSummaryResponse, ScanDetailResponse, SkinAnalysisResponse, HairAnalysisResponse
from app.services.auth_service import get_current_user, sign_upload_url
from app.services.storage_service import (
    MAX_IMAGE_BYTES,
    save_image_bytes,
    load_cv2_image_from_path,
    existing_media,
    cv2_to_file,
    validate_image_upload,
    delete_uploaded_file,
    save_scan_metadata,
    load_scan_metadata,
    safe_patient_dir_name,
    delete_scan_directory,
)


async def _read_upload_bounded(upload: UploadFile, angle_key: str, max_bytes: int = MAX_IMAGE_BYTES) -> bytes:
    """Reads an UploadFile in 64 KB chunks and aborts immediately with 413 if it exceeds max_bytes."""
    chunks: List[bytes] = []
    total = 0
    chunk_size = 64 * 1024
    while True:
        chunk = await upload.read(chunk_size)
        if not chunk:
            break
        total += len(chunk)
        if total > max_bytes:
            raise HTTPException(
                status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
                detail=f"Image '{angle_key}' exceeds maximum allowed size of {max_bytes // (1024 * 1024)} MB.",
            )
        chunks.append(chunk)
    return b"".join(chunks)

logger = logging.getLogger(__name__)
from app.services.ai_service import (
    calculate_health_scores,
    has_visible_face,
    warm_up,
    analyze_multi_angle_scan,
    analyze_regional_findings,
    build_legacy_multi_angle_metadata,
)
from app.ml import skin_predictor, hair_predictor, ModelLoader
from app.ml.labels import REMOVED_SKIN_CLASSES, REMOVED_HAIR_CLASSES
from app.services.recommendation_service import generate_recommendations_for_scan, enrich_recommendation_products

router = APIRouter(prefix="/api/scans", tags=["Scans & Diagnostics"])

class _StepTimer:
    """Collects how long each part of a scan takes, so slow scans can be explained from the logs."""

    def __init__(self) -> None:
        self._last = time.perf_counter()
        self._steps: List[str] = []

    def mark(self, step: str) -> None:
        now = time.perf_counter()
        self._steps.append(f"{step}={now - self._last:.2f}s")
        self._last = now

    def log(self, scan_id: int) -> None:
        logger.info("Scan %s timing: %s", scan_id, " ".join(self._steps))


def _resolve_media_ref(val: Optional[str], key: str, media_status: Dict[str, str], missing_media: List[str], available: Set[str]) -> Optional[str]:
    """Checks availability of stored media without altering the DB; omits missing URLs to prevent 404s."""
    if not val:
        media_status[key] = "not_recorded"
        return None
    if val in available:
        media_status[key] = "available"
        return sign_upload_url(val)
    media_status[key] = "missing"
    if key not in missing_media:
        missing_media.append(key)
    return None


def format_scan_detail(scan: Scan) -> ScanDetailResponse:
    raw_images = {
        "front": scan.image_front,
        "left": scan.image_left,
        "right": scan.image_right,
        "left_profile": scan.image_left,
        "right_profile": scan.image_right,
        "hairline": scan.image_hairline,
        "top_scalp": scan.image_top_scalp,
    }
    media_status: Dict[str, str] = {}
    missing_media: List[str] = []
    heatmap_ref = scan.skin_analysis.heatmap_data if scan.skin_analysis else None
    available = existing_media([*raw_images.values(), heatmap_ref])
    images = {
        "front": _resolve_media_ref(scan.image_front, "front", media_status, missing_media, available),
        "left": _resolve_media_ref(scan.image_left, "left", media_status, missing_media, available),
        "right": _resolve_media_ref(scan.image_right, "right", media_status, missing_media, available),
        "hairline": _resolve_media_ref(scan.image_hairline, "hairline", media_status, missing_media, available),
        "top_scalp": _resolve_media_ref(scan.image_top_scalp, "top_scalp", media_status, missing_media, available),
    }
    images["left_profile"] = images["left"]
    images["right_profile"] = images["right"]
    media_status["left_profile"] = media_status["left"]
    media_status["right_profile"] = media_status["right"]

    skin_resp = None
    if scan.skin_analysis:
        sa = scan.skin_analysis
        raw_boxes = json.loads(sa.bounding_boxes) if sa.bounding_boxes else []
        boxes = [b for b in raw_boxes if b.get("class") != "Wrinkle"]
        heatmap_signed = _resolve_media_ref(sa.heatmap_data, "heatmap", media_status, missing_media, available)
        skin_resp = SkinAnalysisResponse(
            acne_conf=sa.acne_conf or 0.0,
            pimples_conf=sa.pimples_conf or 0.0,
            blackheads_conf=sa.blackheads_conf or 0.0,
            whiteheads_conf=sa.whiteheads_conf or 0.0,
            pigmentation_conf=sa.pigmentation_conf or 0.0,
            dark_spots_conf=sa.dark_spots_conf or 0.0,
            tanning_conf=sa.tanning_conf or 0.0,
            redness_conf=sa.redness_conf or 0.0,
            pores_conf=sa.pores_conf or 0.0,
            bounding_boxes=boxes,
            heatmap_data=heatmap_signed
        )

    hair_resp = None
    if scan.hair_analysis:
        ha = scan.hair_analysis
        hair_resp = HairAnalysisResponse(
            dandruff={"confidence": ha.dandruff_conf or 0.0, "severity": ha.dandruff_severity or "None"},
            dryness={"confidence": ha.dryness_conf or 0.0, "severity": ha.dryness_severity or "None"},
            oily_scalp={"confidence": ha.oily_scalp_conf or 0.0, "severity": ha.oily_scalp_severity or "None"},
            receding_hairline={"confidence": ha.receding_conf or 0.0, "severity": ha.receding_severity or "None"},
        )

    removed_all = REMOVED_SKIN_CLASSES | REMOVED_HAIR_CLASSES
    recs_resp = []
    for r in scan.recommendations:
        if r.problem in removed_all:
            continue
        recs_resp.append({
            "category": r.category,
            "problem": r.problem,
            "causes": json.loads(r.causes) if r.causes else [],
            "to_avoid": json.loads(r.to_avoid) if r.to_avoid else [],
            "home_remedies": json.loads(r.home_remedies) if r.home_remedies else [],
            "ingredients": json.loads(r.ingredients) if r.ingredients else [],
            "products": enrich_recommendation_products(json.loads(r.products) if r.products else {})
        })

    model_status = ModelLoader.get_model_status()
    is_trained = len(model_status.get("artifacts_present", [])) > 0
    skin_backend = model_status.get("skin_model", "heuristic_cv_baseline")
    hair_backend = model_status.get("hair_model", "heuristic_cv_baseline")
    disclaimer = (
        f"Predicted using loaded ML weights ({skin_backend}/{hair_backend})."
        if is_trained
        else "Heuristic OpenCV baseline prediction (no trained ONNX/PyTorch weights loaded). Results are non-diagnostic baseline estimates."
    )

    multi_angle_meta = load_scan_metadata(
        scan.image_front or scan.image_left or scan.image_right or scan.image_hairline or scan.image_top_scalp
    )
    if multi_angle_meta is None:
        multi_angle_meta = build_legacy_multi_angle_metadata(raw_images)
    if "regional_findings" not in multi_angle_meta and scan.image_front:
        front_img = load_cv2_image_from_path(scan.image_front)
        multi_angle_meta["regional_findings"] = analyze_regional_findings(front_img)

    # Filter removed categories from multi_angle_analysis for both new and historical scans
    if isinstance(multi_angle_meta, dict):
        if isinstance(multi_angle_meta.get("combined_skin_findings"), list):
            multi_angle_meta["combined_skin_findings"] = [
                f for f in multi_angle_meta["combined_skin_findings"]
                if f.get("condition") not in REMOVED_SKIN_CLASSES
            ]
        if isinstance(multi_angle_meta.get("combined_hair_findings"), list):
            multi_angle_meta["combined_hair_findings"] = [
                f for f in multi_angle_meta["combined_hair_findings"]
                if f.get("condition") not in REMOVED_HAIR_CLASSES
            ]
        if isinstance(multi_angle_meta.get("angles"), dict):
            for angle_data in multi_angle_meta["angles"].values():
                if isinstance(angle_data, dict):
                    if isinstance(angle_data.get("skin_findings"), list):
                        angle_data["skin_findings"] = [
                            f for f in angle_data["skin_findings"]
                            if f.get("condition") not in REMOVED_SKIN_CLASSES
                        ]
                    if isinstance(angle_data.get("hair_findings"), list):
                        angle_data["hair_findings"] = [
                            f for f in angle_data["hair_findings"]
                            if f.get("condition") not in REMOVED_HAIR_CLASSES
                        ]

    media_available = len(missing_media) == 0
    media_unavailable_msg = None
    if missing_media:
        media_unavailable_msg = (
            "Original scan or heatmap media files are unavailable in storage for: "
            + ", ".join(missing_media)
            + ". Numeric biomarker scores and clinical records remain preserved."
        )

    return ScanDetailResponse(
        id=scan.id,
        user_id=scan.user_id,
        created_at=scan.created_at,
        skin_health_score=scan.skin_health_score,
        hair_health_score=scan.hair_health_score,
        images=images,
        skin_analysis=skin_resp,
        hair_analysis=hair_resp,
        recommendations=recs_resp,
        skin_model_backend=skin_backend,
        hair_model_backend=hair_backend,
        is_trained_ml=is_trained,
        analysis_disclaimer=disclaimer,
        multi_angle_analysis=multi_angle_meta,
        lighting_quality=multi_angle_meta.get("lighting_quality") if multi_angle_meta else None,
        media_available=media_available,
        missing_media=missing_media,
        media_status=media_status,
        media_unavailable_message=media_unavailable_msg,
    )


def _persist_analysis_records(
    db: Session,
    scan: Scan,
    skin_metrics: dict,
    bounding_boxes: list,
    heatmap_url: str,
    hair_metrics: dict,
    current_user: User,
) -> None:
    """Persists real SkinAnalysis, HairAnalysis, and Recommendation rows for a scan."""
    db.add(SkinAnalysis(
        scan_id=scan.id,
        acne_conf=skin_metrics.get("Acne", 0.0),
        pimples_conf=skin_metrics.get("Pimples", 0.0),
        blackheads_conf=skin_metrics.get("Blackheads", 0.0),
        whiteheads_conf=skin_metrics.get("Whiteheads", 0.0),
        pigmentation_conf=skin_metrics.get("Pigmentation", 0.0),
        dark_spots_conf=skin_metrics.get("Dark Spots", 0.0),
        tanning_conf=skin_metrics.get("Tanning", 0.0),
        redness_conf=skin_metrics.get("Redness", 0.0),
        pores_conf=skin_metrics.get("Open Pores", 0.0),
        wrinkles_conf=skin_metrics.get("Wrinkles", 0.0),
        uneven_conf=skin_metrics.get("Uneven Skin Tone", 0.0),
        bounding_boxes=json.dumps(bounding_boxes),
        heatmap_data=heatmap_url
    ))

    db.add(HairAnalysis(
        scan_id=scan.id,
        dandruff_severity=hair_metrics.get("Dandruff", {}).get("severity", "None"),
        thinning_severity=hair_metrics.get("Hair Thinning", {}).get("severity", "None"),
        loss_severity=hair_metrics.get("Hair Loss Indicators", {}).get("severity", "None"),
        dryness_severity=hair_metrics.get("Dry Hair", {}).get("severity", "None"),
        oily_scalp_severity=hair_metrics.get("Oily Scalp", {}).get("severity", "None"),
        split_ends_severity=hair_metrics.get("Split Ends", {}).get("severity", "None"),
        receding_severity=hair_metrics.get("Receding Hairline", {}).get("severity", "None"),
        dandruff_conf=hair_metrics.get("Dandruff", {}).get("confidence", 0.0),
        thinning_conf=hair_metrics.get("Hair Thinning", {}).get("confidence", 0.0),
        loss_conf=hair_metrics.get("Hair Loss Indicators", {}).get("confidence", 0.0),
        dryness_conf=hair_metrics.get("Dry Hair", {}).get("confidence", 0.0),
        oily_scalp_conf=hair_metrics.get("Oily Scalp", {}).get("confidence", 0.0),
        split_ends_conf=hair_metrics.get("Split Ends", {}).get("confidence", 0.0),
        receding_conf=hair_metrics.get("Receding Hairline", {}).get("confidence", 0.0)
    ))

    recs = generate_recommendations_for_scan(
        skin_metrics, hair_metrics, current_user.age, current_user.skin_type, current_user.hair_type
    )
    for r in recs:
        db.add(Recommendation(
            scan_id=scan.id,
            category=r["category"],
            problem=r["problem"],
            causes=json.dumps(r.get("causes", [])),
            to_avoid=json.dumps(r.get("to_avoid", [])),
            home_remedies=json.dumps(r.get("home_remedies", [])),
            ingredients=json.dumps(r.get("ingredients", [])),
            products=json.dumps(r.get("products", {}))
        ))


@router.post("/analyze", response_model=ScanDetailResponse)
async def create_scan_and_analyze(
    front: UploadFile = File(...),
    left_profile: Optional[UploadFile] = File(None),
    right_profile: Optional[UploadFile] = File(None),
    hairline: Optional[UploadFile] = File(None),
    top_scalp: Optional[UploadFile] = File(None),
    left: Optional[UploadFile] = File(None),
    right: Optional[UploadFile] = File(None),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """
    Validates and uploads up to five independent angle images:
    front, left_profile (or legacy left), right_profile (or legacy right), hairline, top_scalp.
    Associates stored files with patient_id and scan_id to prevent cross-patient/cross-scan mixing.
    Preserves full compatibility with existing single-image (front-only) scans and unchanged ML predictors.
    """
    timer = _StepTimer()
    effective_left = left_profile if left_profile is not None else left
    effective_right = right_profile if right_profile is not None else right

    raw_uploads = {
        "front": (front, await _read_upload_bounded(front, "front")),
        "left_profile": (effective_left, await _read_upload_bounded(effective_left, "left_profile")) if effective_left else None,
        "right_profile": (effective_right, await _read_upload_bounded(effective_right, "right_profile")) if effective_right else None,
        "hairline": (hairline, await _read_upload_bounded(hairline, "hairline")) if hairline else None,
        "top_scalp": (top_scalp, await _read_upload_bounded(top_scalp, "top_scalp")) if top_scalp else None,
    }

    # Validate all provided uploads BEFORE creating DB records or writing files to disk
    for angle_key, item in raw_uploads.items():
        if item is None:
            continue
        upload_file, file_bytes = item
        try:
            validate_image_upload(file_bytes, content_type=upload_file.content_type)
        except ValueError as exc:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Invalid '{angle_key}' image: {exc}",
            )

    timer.mark("read_photos")
    saved_urls: List[str] = []
    try:
        # Flush Scan first to obtain unique scan_id so all 5 images are stored under patient_id + scan_id
        scan = Scan(
            user_id=current_user.id,
            created_at=datetime.utcnow(),
            skin_health_score=100,
            hair_health_score=100,
        )
        db.add(scan)
        db.flush()

        safe_patient_id = safe_patient_dir_name(current_user.patient_id, current_user.id)
        scan_subfolder = f"scans/{safe_patient_id}/scan_{scan.id}"

        stored_paths = {}
        for angle_key, item in raw_uploads.items():
            if item is None:
                stored_paths[angle_key] = None
                continue
            upload_file, file_bytes = item
            saved_url = save_image_bytes(
                file_bytes,
                subfolder=scan_subfolder,
                prefix=angle_key,
                content_type=upload_file.content_type,
            )
            stored_paths[angle_key] = saved_url
            saved_urls.append(saved_url)

        timer.mark("store_photos")
        front_url = stored_paths["front"]
        left_url = stored_paths["left_profile"]
        right_url = stored_paths["right_profile"]
        hairline_url = stored_paths["hairline"]
        scalp_url = stored_paths["top_scalp"]

        front_img = load_cv2_image_from_path(front_url)
        if front_img is None:
            raise HTTPException(status_code=400, detail="Could not decode front image for analysis.")
        if not has_visible_face(front_img):
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="No face was found in the Front Face photo. Please retake it facing the camera, in good light, with your face filling most of the frame.",
            )

        images_bundle = {
            "front": front_img,
            "left": load_cv2_image_from_path(left_url),
            "right": load_cv2_image_from_path(right_url),
            "hairline": load_cv2_image_from_path(hairline_url),
            "top_scalp": load_cv2_image_from_path(scalp_url),
        }

        timer.mark("load_photos")
        multi_result = analyze_multi_angle_scan(
            images_bundle,
            skin_fn=lambda img: skin_predictor.predict({"front": img}),
            hair_fn=lambda img: hair_predictor.predict({"top_scalp": img}),
        )
        timer.mark("analyse")
        skin_metrics = multi_result["combined_skin_metrics"]
        bounding_boxes = multi_result["bounding_boxes"]
        heatmap_img = multi_result["heatmap_img"]
        hair_metrics = multi_result["combined_hair_metrics"]

        heatmap_url = cv2_to_file(heatmap_img, subfolder="heatmaps", prefix=f"scan_{scan.id}_heatmap")
        if heatmap_url:
            saved_urls.append(heatmap_url)
        skin_score, hair_score = calculate_health_scores(skin_metrics, hair_metrics)

        meta_url = save_scan_metadata(scan_subfolder, "multi_angle_analysis.json", multi_result["metadata"])
        if meta_url:
            saved_urls.append(meta_url)

        scan.skin_health_score = skin_score
        scan.hair_health_score = hair_score
        scan.image_front = front_url
        scan.image_left = left_url
        scan.image_right = right_url
        scan.image_hairline = hairline_url
        scan.image_top_scalp = scalp_url

        _persist_analysis_records(db, scan, skin_metrics, bounding_boxes, heatmap_url, hair_metrics, current_user)
        db.commit()
        db.refresh(scan)
        timer.mark("save")
        detail = format_scan_detail(scan)
        timer.mark("build_response")
        timer.log(scan.id)
        return detail
    except HTTPException:
        db.rollback()
        for url in saved_urls:
            delete_uploaded_file(url)
        raise
    except Exception as exc:
        db.rollback()
        for url in saved_urls:
            delete_uploaded_file(url)
        logger.exception("Scan processing failed for user_id=%s", current_user.id)
        detail = f"Scan processing failed: {exc}" if (DEBUG or ENVIRONMENT != "production") else "Scan processing failed due to an internal error."
        raise HTTPException(status_code=500, detail=detail) from exc

@router.post("/warmup", status_code=status.HTTP_204_NO_CONTENT)
def warm_up_analysis(current_user: User = Depends(get_current_user)):
    """Called when the New Scan page opens, so the face model is ready by the time photos are sent."""
    warm_up()


@router.post("/mock", response_model=ScanDetailResponse)
def create_mock_scan(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    """Generates a synthetic test image and runs the actual active predictor pipeline (no hardcoded scores)."""
    img = np.zeros((480, 640, 3), dtype=np.uint8)
    img[:] = (215, 225, 235)
    cv2.circle(img, (240, 200), 20, (140, 140, 245), -1)
    cv2.circle(img, (400, 210), 15, (60, 60, 220), -1)

    saved_urls: List[str] = []
    try:
        front_url = cv2_to_file(img, "scans", "mock_front")
        scalp_url = cv2_to_file(img, "scans", "mock_scalp")
        saved_urls.extend([u for u in (front_url, scalp_url) if u])

        skin_metrics, boxes, heatmap = skin_predictor.predict({"front": img})
        heatmap_url = cv2_to_file(heatmap, "heatmaps", "mock_heatmap")
        if heatmap_url:
            saved_urls.append(heatmap_url)
        hair_metrics = hair_predictor.predict({"top_scalp": img})
        skin_score, hair_score = calculate_health_scores(skin_metrics, hair_metrics)

        scan = Scan(
            user_id=current_user.id,
            created_at=datetime.utcnow(),
            skin_health_score=skin_score,
            hair_health_score=hair_score,
            image_front=front_url,
            image_top_scalp=scalp_url,
        )
        db.add(scan)
        db.flush()
        _persist_analysis_records(db, scan, skin_metrics, boxes, heatmap_url, hair_metrics, current_user)
        db.commit()
        db.refresh(scan)
        return format_scan_detail(scan)
    except Exception as exc:
        db.rollback()
        for url in saved_urls:
            delete_uploaded_file(url)
        logger.exception("Demo mock scan failed for user_id=%s", current_user.id)
        detail = f"Demo scan failed: {exc}" if (DEBUG or ENVIRONMENT != "production") else "Demo scan failed due to an internal error."
        raise HTTPException(status_code=500, detail=detail) from exc

def _collect_scan_file_urls(scan: Scan) -> List[str]:
    """Collects all image, heatmap, and sidecar metadata URLs associated with a Scan."""
    urls: List[str] = []
    for attr in (
        "image_front", "image_left", "image_right",
        "image_forehead", "image_chin", "image_hairline",
        "image_top_scalp", "image_back_scalp",
    ):
        val = getattr(scan, attr, None)
        if val:
            urls.append(val)
            if "/uploads/" in val and val.endswith((".jpg", ".jpeg", ".png", ".webp")):
                meta_url = val.rsplit("/", 1)[0] + "/multi_angle_analysis.json"
                if meta_url not in urls:
                    urls.append(meta_url)
    if scan.skin_analysis and scan.skin_analysis.heatmap_data:
        hm = scan.skin_analysis.heatmap_data
        if isinstance(hm, str) and hm.startswith("/uploads/"):
            urls.append(hm)
    return urls


def _cleanup_scan_storage(urls: List[str], patient_id: Optional[str], user_id: int, scan_id: Optional[int] = None) -> None:
    """Best-effort file cleanup after DB transaction commits safely."""
    for url in urls:
        delete_uploaded_file(url)
    delete_scan_directory(patient_id, fallback_user_id=user_id, scan_id=scan_id)


@router.get("", response_model=List[ScanSummaryResponse])
def get_user_scans(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    scans = (
        db.query(Scan)
        .options(joinedload(Scan.skin_analysis))
        .filter(Scan.user_id == current_user.id)
        .order_by(Scan.created_at.desc())
        .all()
    )
    available = existing_media(
        ref
        for s in scans
        for ref in (s.image_front, s.image_top_scalp, s.skin_analysis.heatmap_data if s.skin_analysis else None)
    )
    out = []
    for s in scans:
        item = ScanSummaryResponse.model_validate(s)
        summary_status: Dict[str, str] = {}
        missing: List[str] = []
        item.image_front = _resolve_media_ref(s.image_front, "front", summary_status, missing, available)
        item.image_top_scalp = _resolve_media_ref(s.image_top_scalp, "top_scalp", summary_status, missing, available)
        heatmap = s.skin_analysis.heatmap_data if s.skin_analysis else None
        if heatmap and heatmap not in available:
            missing.append("heatmap")
        item.media_available = len(missing) == 0
        item.missing_media = missing
        out.append(item)
    return out

@router.delete("")
def delete_all_user_scans(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    """Deletes all scans, analysis records, recommendations, and stored media for the authenticated patient."""
    scans = db.query(Scan).filter(Scan.user_id == current_user.id).all()
    if not scans:
        return {"message": "No scan history to delete.", "deleted_count": 0}

    collected_urls: List[str] = []
    scan_ids: List[int] = []
    for sc in scans:
        scan_ids.append(sc.id)
        collected_urls.extend(_collect_scan_file_urls(sc))

    try:
        for sc in scans:
            db.delete(sc)
        db.commit()
    except Exception as exc:
        db.rollback()
        logger.exception("Deleting scan history failed for user_id=%s", current_user.id)
        raise HTTPException(status_code=500, detail="Failed to delete scan history.") from exc

    for sid in scan_ids:
        delete_scan_directory(current_user.patient_id, fallback_user_id=current_user.id, scan_id=sid)
    _cleanup_scan_storage(collected_urls, current_user.patient_id, current_user.id, scan_id=None)
    return {"message": f"Deleted {len(scan_ids)} scan record(s) and associated files.", "deleted_count": len(scan_ids)}

@router.get("/{scan_id}", response_model=ScanDetailResponse)
def get_scan(scan_id: int, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    scan = db.query(Scan).filter(Scan.id == scan_id).first()
    if not scan:
        raise HTTPException(status_code=404, detail="Scan record not found")
    if scan.user_id != current_user.id and not current_user.is_admin:
        raise HTTPException(status_code=403, detail="Not authorized to view this scan")
    return format_scan_detail(scan)

@router.delete("/{scan_id}")
def delete_scan(scan_id: int, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    scan = db.query(Scan).filter(Scan.id == scan_id).first()
    if not scan:
        raise HTTPException(status_code=404, detail="Scan not found")
    if scan.user_id != current_user.id and not current_user.is_admin:
        raise HTTPException(status_code=403, detail="Not authorized")

    owner_patient_id = scan.user.patient_id if scan.user else current_user.patient_id
    owner_user_id = scan.user_id
    file_urls = _collect_scan_file_urls(scan)

    try:
        db.delete(scan)
        db.commit()
    except Exception as exc:
        db.rollback()
        logger.exception("Deleting scan_id=%s failed", scan_id)
        raise HTTPException(status_code=500, detail="Failed to delete scan.") from exc

    _cleanup_scan_storage(file_urls, owner_patient_id, owner_user_id, scan_id=scan_id)
    return {"message": "Scan and associated files deleted successfully", "deleted_scan_id": scan_id}
