from pydantic import BaseModel, Field
from typing import List, Dict, Any, Optional, Union
from app.schemas.common import UTCDatetime

class RecommendationItemResponse(BaseModel):
    category: str
    problem: str
    causes: List[str] = []
    to_avoid: List[str] = []
    home_remedies: List[str] = []
    ingredients: List[str] = []
    products: Union[Dict[str, Any], List[Any]] = {}

class RoutineStep(BaseModel):
    step: int
    time: Optional[str] = None
    day: Optional[str] = None
    category: str
    product: Dict[str, Any]
    instruction: str

class RoutineResponse(BaseModel):
    morning: List[RoutineStep]
    night: List[RoutineStep]
    weekly: List[RoutineStep]
    focus_areas: List[str]

class ChatRequest(BaseModel):
    message: str = Field(..., max_length=2000)
    session_id: Optional[str] = "default"
    scan_id: Optional[int] = None

class ChatResponse(BaseModel):
    reply: str
    source: str  # "groq" or "offline_kb"

class FeedbackCreate(BaseModel):
    rating: int = Field(default=5, ge=1, le=5)
    message: str = Field(..., max_length=2000)

class FeedbackResponse(BaseModel):
    id: int
    user_id: Optional[int]
    username: Optional[str]
    rating: int
    message: str
    created_at: UTCDatetime

class AnalyticsSummaryResponse(BaseModel):
    total_users: int
    total_scans: int
    avg_skin_score: float
    avg_hair_score: float
    model_engine: str
    model_accuracy: Optional[float] = None  # None until a trained model has been evaluated
