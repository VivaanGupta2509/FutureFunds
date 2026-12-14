export const API_BASE =
  process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000";

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    cache: "no-store",
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(text || `API error ${res.status}`);
  }
  return res.json() as Promise<T>;
}

export interface LenderSummary {
  id: number;
  name: string;
  code: string;
  description: string;
  total_capital_usd: number;
  borrower_count: number;
  portfolio_exposure_usd: number;
}

export interface BorrowerRow {
  id: number;
  student_id: string;
  full_name: string;
  email: string;
  cgpa: number;
  backlogs: number;
  degree_level: string;
  field_of_study: string;
  stem_designated: number;
  institute_tier: number;
  destination_country: string;
  internships_count: number;
  certifications_count: number;
  projects_count: number;
  skills_match_score: number;
  applications_submitted: number;
  interviews_scheduled: number;
  loan_amount_usd: number;
  interest_rate: number;
  tenure_months: number;
  moratorium_months: number;
  estimated_emi_usd: number;
  disbursement_year: number;
  model_name: string;
  prob_3m: number;
  prob_6m: number;
  prob_12m: number;
  risk_tier: "High" | "Medium" | "Low";
  expected_salary_usd: number;
  expected_salary_min: number;
  expected_salary_max: number;
}

export interface LenderDashboardResponse {
  lender: LenderSummary;
  active_model: "lightgbm" | "xgboost";
  stats: {
    total_borrowers: number;
    total_exposure_usd: number;
    avg_loan_usd: number;
    at_risk_exposure_usd: number;
    high_risk_count: number;
    medium_risk_count: number;
    low_risk_count: number;
    avg_prob_3m: number;
    avg_prob_6m: number;
    avg_prob_12m: number;
    avg_expected_salary_usd: number;
  };
  risk_by_field: Array<{
    field: string;
    High: number;
    Medium: number;
    Low: number;
    total: number;
  }>;
  borrowers: BorrowerRow[];
}

export interface ShapDriver {
  feature: string;
  label: string;
  value: string | number;
  shap_value: number;
  impact: "positive" | "negative";
}

export interface LenderStudentDetail extends BorrowerRow {
  lender_name: string;
  institute_placement_rate: number;
  industry_demand_index: number;
  macro_job_market_index: number;
  visa_friendliness_score: number;
  internship_performance_score: number;
  prior_work_exp_months: number;
  job_portal_activity_score: number;
  skills: string[];
  certifications: string[];
  projects: string[];
  shap_drivers: ShapDriver[];
  prediction_updated_at: string;
}

export interface ModelMetricRun {
  model_name: "lightgbm" | "xgboost";
  accuracy: number;
  precision_score: number;
  recall_score: number;
  f1_score: number;
  roc_auc: number;
  brier_score: number;
  train_time_ms: number;
  inference_latency_ms: number;
  confusion_matrix: [[number, number], [number, number]];
  feature_importance: Array<{ feature: string; importance: number }>;
  salary_rmse: number;
  salary_r2: number;
  dataset_rows: number;
  is_active: number;
  trained_at: string;
}

export interface ModelComparisonResponse {
  active_model: "lightgbm" | "xgboost";
  dataset_rows: number;
  trained_at: string;
  models: Record<"lightgbm" | "xgboost", ModelMetricRun>;
}

export interface WhatIfResponse {
  model_name: string;
  prob_3m: number;
  prob_6m: number;
  prob_12m: number;
  risk_tier: "High" | "Medium" | "Low";
  expected_salary_usd: number;
  expected_salary_min: number;
  expected_salary_max: number;
  shap_drivers: ShapDriver[];
}

export interface StudentLoginItem {
  id: number;
  student_id: string;
  full_name: string;
  degree_level: string;
  field_of_study: string;
  destination_country: string;
}

export interface StudentRecommendation {
  feature: string;
  title: string;
  category: string;
  action: string;
  priority: string;
}

export interface RoadmapItem {
  id: number;
  title: string;
  category: string;
  impact_area: string;
  status: "pending" | "in_progress" | "completed";
  source: string;
  updated_at: string;
}

export interface StudentPortalResponse {
  id: number;
  student_id: string;
  full_name: string;
  email: string;
  profile: {
    cgpa: number;
    backlogs: number;
    degree_level: string;
    field_of_study: string;
    stem_designated: number;
    institute_tier: number;
    destination_country: string;
    internships_count: number;
    internship_performance_score: number;
    certifications_count: number;
    projects_count: number;
    skills_match_score: number;
    prior_work_exp_months: number;
    applications_submitted: number;
    interviews_scheduled: number;
    job_portal_activity_score: number;
    skills: string[];
    certifications: string[];
    projects: string[];
    updated_at: string;
  };
  recommendations: StudentRecommendation[];
  roadmap: RoadmapItem[];
}

export interface DatasetRowsResponse {
  total_rows: number;
  page: number;
  page_size: number;
  summary: {
    placed_3m_rate: number;
    placed_6m_rate: number;
    placed_12m_rate: number;
    avg_cgpa: number;
    avg_salary_usd: number;
  };
  rows: Array<Record<string, string | number>>;
}

export const api = {
  listLenders: () => request<LenderSummary[]>("/api/lender/list"),
  getLenderDashboard: (lenderId: number) =>
    request<LenderDashboardResponse>(`/api/lender/${lenderId}/dashboard`),
  getLenderStudentDetail: (studentId: number) =>
    request<LenderStudentDetail>(`/api/lender/student/${studentId}`),

  getModelComparison: () => request<ModelComparisonResponse>("/api/ml/comparison"),
  switchActiveModel: (model_name: "lightgbm" | "xgboost") =>
    request<{ active_model: string; repredicted_students: number }>(
      "/api/ml/active-model",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ model_name }),
      }
    ),
  runWhatIf: (payload: Record<string, string | number>) =>
    request<WhatIfResponse>("/api/ml/what-if", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    }),

  listDatasetRows: (params: {
    page?: number;
    page_size?: number;
    search?: string;
    field_of_study?: string;
    destination_country?: string;
  }) => {
    const qs = new URLSearchParams();
    if (params.page) qs.set("page", String(params.page));
    if (params.page_size) qs.set("page_size", String(params.page_size));
    if (params.search) qs.set("search", params.search);
    if (params.field_of_study) qs.set("field_of_study", params.field_of_study);
    if (params.destination_country)
      qs.set("destination_country", params.destination_country);
    return request<DatasetRowsResponse>(`/api/dataset/rows?${qs.toString()}`);
  },
  addDatasetRow: (payload: Record<string, string | number>) =>
    request<{ status: string; student_id: string; total_rows: number }>(
      "/api/dataset/rows",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      }
    ),
  updateDatasetRow: (
    studentId: string,
    payload: Record<string, string | number>
  ) =>
    request<{ status: string; student_id: string; total_rows: number }>(
      `/api/dataset/rows/${encodeURIComponent(studentId)}`,
      {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      }
    ),
  deleteDatasetRow: (studentId: string) =>
    request<{ status: string; student_id: string; total_rows: number }>(
      `/api/dataset/rows/${encodeURIComponent(studentId)}`,
      { method: "DELETE" }
    ),
  uploadDatasetCsv: async (file: File) => {
    const form = new FormData();
    form.append("file", file);
    return request<{ status: string; total_rows: number }>(
      "/api/dataset/upload",
      { method: "POST", body: form }
    );
  },
  retrainModels: () =>
    request<{
      status: string;
      active_model: string;
      repredicted_demo_students: number;
    }>("/api/dataset/retrain", { method: "POST" }),

  listStudentsForLogin: () =>
    request<StudentLoginItem[]>("/api/student/list"),
  getStudentPortal: (studentId: number) =>
    request<StudentPortalResponse>(`/api/student/${studentId}`),
  updateStudentProfile: (
    studentId: number,
    payload: Record<string, unknown>
  ) =>
    request<StudentPortalResponse>(`/api/student/${studentId}/profile`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    }),
  addRoadmapItem: (
    studentId: number,
    payload: { title: string; category: string; impact_area: string }
  ) =>
    request<RoadmapItem>(`/api/student/${studentId}/roadmap`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    }),
  updateRoadmapItem: (
    studentId: number,
    itemId: number,
    status: "pending" | "in_progress" | "completed"
  ) =>
    request<RoadmapItem>(`/api/student/${studentId}/roadmap/${itemId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    }),
};
