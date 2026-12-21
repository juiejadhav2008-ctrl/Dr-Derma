// Shapes returned by the Dr.Derma server. Mirrors frontend/src/types.ts and backend/app/schemas.

export interface User {
  id: number;
  username: string;
  email: string;
  patient_id: string;
  age: number | null;
  skin_type: string | null;
  hair_type: string | null;
  gender: string | null;
  medical_history?: string | null;
  is_admin: boolean;
  created_at: string;
}

export interface Session {
  access_token: string;
  user: User;
}

export interface SkinAnalysis {
  acne_conf: number;
  pimples_conf: number;
  blackheads_conf: number;
  whiteheads_conf: number;
  pigmentation_conf: number;
  dark_spots_conf: number;
  tanning_conf: number;
  redness_conf: number;
  pores_conf: number;
  heatmap_data?: string | null;
}

export interface HairFinding {
  confidence: number;
  severity: string;
}

export interface HairAnalysis {
  dandruff: HairFinding;
  dryness: HairFinding;
  oily_scalp: HairFinding;
  receding_hairline: HairFinding;
}

export interface Product {
  name: string;
  price?: string | null;
  price_usd?: string | null;
  price_inr?: string | null;
  exchange_rate_usd_to_inr?: number | null;
  exchange_rate_date?: string | null;
  benefit?: string | null;
}

export interface Recommendation {
  category: string;
  problem: string;
  causes: string[];
  to_avoid: string[];
  home_remedies: string[];
  ingredients: string[];
  products: { premium?: Product[]; affordable?: Product[] } | (Product | string)[];
}

export interface ScanSummary {
  id: number;
  created_at: string;
  skin_health_score: number;
  hair_health_score: number;
  image_front?: string | null;
  image_top_scalp?: string | null;
  media_available?: boolean;
}

export interface LightingQuality {
  scope: string;
  mean_brightness: number;
  exposure_status: string;
  is_uneven_lighting: boolean;
  sharpness_laplacian_var: number;
}

export interface AngleReport {
  label?: string;
  status?: 'analyzed' | 'unclear' | 'legacy_recorded' | 'missing' | string;
  clarity_reason?: string | null;
  clarity_score?: number | null;
}

export interface ScanDetail {
  id: number;
  created_at: string;
  skin_health_score: number;
  hair_health_score: number;
  images: {
    front?: string | null;
    left?: string | null;
    right?: string | null;
    hairline?: string | null;
    top_scalp?: string | null;
  };
  skin_analysis?: SkinAnalysis | null;
  hair_analysis?: HairAnalysis | null;
  recommendations: Recommendation[];
  is_trained_ml?: boolean;
  multi_angle_analysis?: {
    angles?: Record<string, AngleReport>;
    overall_skin_assessment?: string;
    overall_scalp_hair_assessment?: string;
    lighting_quality?: LightingQuality | null;
  } | null;
  lighting_quality?: LightingQuality | null;
  media_unavailable_message?: string | null;
}

export interface RoutineStep {
  step: number;
  time?: string | null;
  day?: string | null;
  category: string;
  product: Product;
  instruction: string;
}

export interface Routine {
  morning: RoutineStep[];
  night: RoutineStep[];
  weekly: RoutineStep[];
  focus_areas: string[];
}

export interface ChatReply {
  reply: string;
  source: string;
}

export interface AdminTotals {
  total_users: number;
  total_scans: number;
  avg_skin_score: number;
  avg_hair_score: number;
  model_engine: string;
  model_accuracy: number | null;
}

export interface Feedback {
  id: number;
  username: string | null;
  rating: number;
  message: string;
  created_at: string;
}

export interface ProfileUpdate {
  age?: number;
  skin_type?: string;
  hair_type?: string;
  gender?: string;
  medical_history?: string;
}
