export type UserRole = "manager" | "employee";

export interface TeamMember {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  title: string;
  department: string;
  avatar_initials: string;
}

export interface Review {
  id: string;
  employee_id: string;
  manager_id: string;
  review_month: string; // YYYY-MM format, e.g. "2026-12"
  output_quality: number; // 1..5
  attendance: number; // 1..5
  teamwork: number; // 1..5
  overall_score: number; // average of the 3 dimensions (rounded to 2 decimals)
  comment: string;
  ai_consistency_note?: string | null;
  created_at: string; // ISO timestamp
  updated_at?: string;
}

export interface ReviewInput {
  employee_id: string;
  manager_id: string;
  review_month: string;
  output_quality: number;
  attendance: number;
  teamwork: number;
  comment: string;
  ai_consistency_note?: string | null;
}

export interface FeedbackAnalysisResult {
  source: "gemini" | "heuristic";
  notice?: string;
  consistency_status: "aligned" | "warning" | "mismatch";
  consistency_reason: string;
  specificity_score: number; // 1..10
  strengths_detected: string[];
  missing_context: string[];
  suggested_rewrite: string;
  improvement_actions: string[];
}

export interface TrendSummaryResult {
  source: "gemini" | "heuristic";
  notice?: string;
  employee_id: string;
  headline: string;
  trend_direction: "improving" | "steady" | "declining" | "insufficient_data";
  summary_paragraph: string;
  key_highlights: string[];
  coaching_actions: string[];
}

export interface HrQueryResult {
  source: "gemini" | "heuristic";
  notice?: string;
  answer: string;
  matched_employees: Array<{
    id: string;
    name: string;
    department: string;
    detail: string;
  }>;
  follow_up_suggestions: string[];
}
