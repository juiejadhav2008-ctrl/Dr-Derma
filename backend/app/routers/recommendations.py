import json
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from app.database import get_db
from app.models.user import User
from app.models.scan import Scan
from app.schemas.recommendation import RoutineResponse, RecommendationItemResponse
from app.services.auth_service import get_current_user
from app.ml.labels import REMOVED_SKIN_CLASSES, REMOVED_HAIR_CLASSES
from app.services.recommendation_service import (
    generate_routine,
    generate_recommendations_for_scan,
    enrich_recommendation_products,
)

router = APIRouter(prefix="/api/recommendations", tags=["Recommendations & Routines"])

@router.get("/latest", response_model=list[RecommendationItemResponse])
def get_latest_recommendations(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    scan = db.query(Scan).filter(Scan.user_id == current_user.id).order_by(Scan.created_at.desc()).first()
    if not scan:
        # Return general maintenance if no scan exists yet
        recs = generate_recommendations_for_scan({}, {}, current_user.age, current_user.skin_type, current_user.hair_type)
        return [RecommendationItemResponse.model_validate(r) for r in recs]

    removed_all = REMOVED_SKIN_CLASSES | REMOVED_HAIR_CLASSES
    recs_out = []
    for r in scan.recommendations:
        if r.problem in removed_all:
            continue
        recs_out.append({
            "category": r.category,
            "problem": r.problem,
            "causes": json.loads(r.causes) if r.causes else [],
            "to_avoid": json.loads(r.to_avoid) if r.to_avoid else [],
            "home_remedies": json.loads(r.home_remedies) if r.home_remedies else [],
            "ingredients": json.loads(r.ingredients) if r.ingredients else [],
            "products": enrich_recommendation_products(json.loads(r.products) if r.products else {})
        })
    return recs_out

@router.get("/routine", response_model=RoutineResponse)
def get_routine(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    scan = db.query(Scan).filter(Scan.user_id == current_user.id).order_by(Scan.created_at.desc()).first()
    skin_metrics = {}
    hair_metrics = {}
    if scan:
        if scan.skin_analysis:
            sa = scan.skin_analysis
            skin_metrics = {
                "Acne": sa.acne_conf or 0.0,
                "Pimples": sa.pimples_conf or 0.0,
                "Blackheads": sa.blackheads_conf or 0.0,
                "Whiteheads": sa.whiteheads_conf or 0.0,
                "Pigmentation": sa.pigmentation_conf or 0.0,
                "Dark Spots": sa.dark_spots_conf or 0.0,
                "Tanning": sa.tanning_conf or 0.0,
                "Redness": sa.redness_conf or 0.0,
                "Open Pores": sa.pores_conf or 0.0,
            }
        if scan.hair_analysis:
            ha = scan.hair_analysis
            hair_metrics = {
                "Dandruff": {"confidence": ha.dandruff_conf or 0.0},
                "Dry Hair": {"confidence": ha.dryness_conf or 0.0},
                "Oily Scalp": {"confidence": ha.oily_scalp_conf or 0.0},
                "Receding Hairline": {"confidence": ha.receding_conf or 0.0},
            }
    
    routine_data = generate_routine(skin_metrics, hair_metrics, current_user.age, current_user.skin_type, current_user.hair_type)
    return RoutineResponse.model_validate(routine_data)
