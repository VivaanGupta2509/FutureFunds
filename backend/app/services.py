"""Database seeding, prediction synchronization, and portfolio helpers."""

from __future__ import annotations

import json
import math
from datetime import datetime, timezone
from typing import Any, Dict, Optional

import pandas as pd

from app.database import get_connection, init_db
from app.ml.data_generator import DEMO_CSV_PATH, generate_all_datasets
from app.ml.predictor import predictor
from app.ml.trainer import BUNDLE_PATH, train_and_persist

LENDER_META = [
    {
        "name": "Prodigy Finance",
        "code": "PRODIGY",
        "description": "Cross-border postgraduate education loans for global STEM & MBA programs.",
        "total_capital_usd": 125_000_000.0,
    },
    {
        "name": "HDFC Credila",
        "code": "CREDILA",
        "description": "Dedicated education financing for overseas and domestic higher education.",
        "total_capital_usd": 180_000_000.0,
    },
    {
        "name": "Axis Bank Edu",
        "code": "AXIS",
        "description": "Structured student loan portfolios across global engineering and management tracks.",
        "total_capital_usd": 140_000_000.0,
    },
    {
        "name": "MPOWER Financing",
        "code": "MPOWER",
        "description": "No-cosigner international student loans focused on future career employability.",
        "total_capital_usd": 95_000_000.0,
    },
]


def _estimate_emi(principal: float, annual_rate_pct: float, tenure_months: int) -> float:
    r = (annual_rate_pct / 100.0) / 12.0
    if r <= 0:
        return round(principal / max(tenure_months, 1), 2)
    factor = math.pow(1 + r, tenure_months)
    emi = principal * r * factor / (factor - 1)
    return round(emi, 2)


def get_active_model_name() -> str:
    conn = get_connection()
    try:
        row = conn.execute(
            "SELECT model_name FROM model_runs WHERE is_active = 1 ORDER BY id DESC LIMIT 1"
        ).fetchone()
        return str(row["model_name"]) if row else "lightgbm"
    finally:
        conn.close()


def sync_model_runs_from_summary(summary: Dict[str, Any], active_model: str = "lightgbm") -> None:
    conn = get_connection()
    try:
        conn.execute("UPDATE model_runs SET is_active = 0")
        trained_at = summary["trained_at"]
        dataset_rows = int(summary["dataset_rows"])
        for family in ("lightgbm", "xgboost"):
            m = summary["models"][family]
            conn.execute(
                """
                INSERT INTO model_runs (
                    model_name, accuracy, precision_score, recall_score, f1_score,
                    roc_auc, brier_score, train_time_ms, inference_latency_ms,
                    confusion_matrix_json, feature_importance_json,
                    salary_rmse, salary_r2, dataset_rows, is_active, trained_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    family,
                    m["accuracy"],
                    m["precision_score"],
                    m["recall_score"],
                    m["f1_score"],
                    m["roc_auc"],
                    m["brier_score"],
                    m["train_time_ms"],
                    m["inference_latency_ms"],
                    json.dumps(m["confusion_matrix"]),
                    json.dumps(m["feature_importance"]),
                    m["salary_rmse"],
                    m["salary_r2"],
                    dataset_rows,
                    1 if family == active_model else 0,
                    trained_at,
                ),
            )
        conn.commit()
    finally:
        conn.close()


def _row_to_feature_dict(student_row: Any, loan_amount_usd: float) -> Dict[str, Any]:
    return {
        "cgpa": float(student_row["cgpa"]),
        "backlogs": int(student_row["backlogs"]),
        "degree_level": str(student_row["degree_level"]),
        "field_of_study": str(student_row["field_of_study"]),
        "stem_designated": int(student_row["stem_designated"]),
        "institute_tier": int(student_row["institute_tier"]),
        "institute_placement_rate": float(student_row["institute_placement_rate"]),
        "destination_country": str(student_row["destination_country"]),
        "industry_demand_index": float(student_row["industry_demand_index"]),
        "macro_job_market_index": float(student_row["macro_job_market_index"]),
        "visa_friendliness_score": float(student_row["visa_friendliness_score"]),
        "internships_count": int(student_row["internships_count"]),
        "internship_performance_score": float(student_row["internship_performance_score"]),
        "certifications_count": int(student_row["certifications_count"]),
        "projects_count": int(student_row["projects_count"]),
        "skills_match_score": float(student_row["skills_match_score"]),
        "prior_work_exp_months": int(student_row["prior_work_exp_months"]),
        "applications_submitted": int(student_row["applications_submitted"]),
        "interviews_scheduled": int(student_row["interviews_scheduled"]),
        "job_portal_activity_score": float(student_row["job_portal_activity_score"]),
        "loan_amount_usd": float(loan_amount_usd),
    }


def repredict_student(student_db_id: int, model_name: Optional[str] = None) -> Dict[str, Any]:
    """Run fresh ML inference + SHAP for one student and persist to SQLite."""
    active = model_name or get_active_model_name()
    conn = get_connection()
    try:
        row = conn.execute(
            """
            SELECT s.*, l.loan_amount_usd
            FROM students s
            JOIN loans l ON l.student_id = s.id
            WHERE s.id = ?
            """,
            (student_db_id,),
        ).fetchone()
        if not row:
            raise ValueError(f"Student id={student_db_id} not found")

        features = _row_to_feature_dict(row, row["loan_amount_usd"])
        pred = predictor.predict_one(features, model_name=active)
        now = datetime.now(timezone.utc).isoformat()

        conn.execute(
            """
            INSERT INTO predictions (
                student_id, model_name, prob_3m, prob_6m, prob_12m, risk_tier,
                expected_salary_usd, expected_salary_min, expected_salary_max,
                shap_values_json, recommendations_json, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(student_id) DO UPDATE SET
                model_name = excluded.model_name,
                prob_3m = excluded.prob_3m,
                prob_6m = excluded.prob_6m,
                prob_12m = excluded.prob_12m,
                risk_tier = excluded.risk_tier,
                expected_salary_usd = excluded.expected_salary_usd,
                expected_salary_min = excluded.expected_salary_min,
                expected_salary_max = excluded.expected_salary_max,
                shap_values_json = excluded.shap_values_json,
                recommendations_json = excluded.recommendations_json,
                updated_at = excluded.updated_at
            """,
            (
                student_db_id,
                pred["model_name"],
                pred["prob_3m"],
                pred["prob_6m"],
                pred["prob_12m"],
                pred["risk_tier"],
                pred["expected_salary_usd"],
                pred["expected_salary_min"],
                pred["expected_salary_max"],
                json.dumps(pred["shap_drivers"]),
                json.dumps(pred["recommendations"]),
                now,
            ),
        )
        conn.commit()
        return pred
    finally:
        conn.close()


def repredict_all_demo_students(model_name: Optional[str] = None) -> int:
    active = model_name or get_active_model_name()
    conn = get_connection()
    try:
        ids = [r["id"] for r in conn.execute("SELECT id FROM students").fetchall()]
    finally:
        conn.close()

    for sid in ids:
        repredict_student(sid, model_name=active)
    return len(ids)


def bootstrap_application() -> None:
    """Initialize SQLite, ensure models exist, and seed demo cohort if empty."""
    init_db()

    if not DEMO_CSV_PATH.exists():
        generate_all_datasets()

    if not BUNDLE_PATH.exists():
        summary = train_and_persist()
    else:
        predictor.load()
        summary = predictor.get_summary()

    conn = get_connection()
    try:
        lender_count = conn.execute("SELECT COUNT(*) FROM lenders").fetchone()[0]
        if lender_count == 0:
            for lm in LENDER_META:
                conn.execute(
                    "INSERT INTO lenders (name, code, description, total_capital_usd) VALUES (?, ?, ?, ?)",
                    (lm["name"], lm["code"], lm["description"], lm["total_capital_usd"]),
                )
            conn.commit()

        runs_count = conn.execute("SELECT COUNT(*) FROM model_runs").fetchone()[0]
        if runs_count == 0:
            sync_model_runs_from_summary(summary, active_model="lightgbm")

        student_count = conn.execute("SELECT COUNT(*) FROM students").fetchone()[0]
        if student_count == 0:
            demo_df = pd.read_csv(DEMO_CSV_PATH)
            lender_rows = conn.execute("SELECT id, name FROM lenders").fetchall()
            lender_map = {r["name"]: r["id"] for r in lender_rows}
            now = datetime.now(timezone.utc).isoformat()

            for idx, row in demo_df.iterrows():
                lender_id = lender_map[str(row["lender_name"])]
                cur = conn.execute(
                    """
                    INSERT INTO students (
                        student_id, full_name, email, lender_id,
                        cgpa, backlogs, degree_level, field_of_study, stem_designated,
                        institute_tier, institute_placement_rate, destination_country,
                        industry_demand_index, macro_job_market_index, visa_friendliness_score,
                        internships_count, internship_performance_score, certifications_count,
                        projects_count, skills_match_score, prior_work_exp_months,
                        applications_submitted, interviews_scheduled, job_portal_activity_score,
                        skills_json, certifications_json, projects_json, updated_at
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    (
                        str(row["student_id"]),
                        str(row["full_name"]),
                        str(row["email"]),
                        lender_id,
                        float(row["cgpa"]),
                        int(row["backlogs"]),
                        str(row["degree_level"]),
                        str(row["field_of_study"]),
                        int(row["stem_designated"]),
                        int(row["institute_tier"]),
                        float(row["institute_placement_rate"]),
                        str(row["destination_country"]),
                        float(row["industry_demand_index"]),
                        float(row["macro_job_market_index"]),
                        float(row["visa_friendliness_score"]),
                        int(row["internships_count"]),
                        float(row["internship_performance_score"]),
                        int(row["certifications_count"]),
                        int(row["projects_count"]),
                        float(row["skills_match_score"]),
                        int(row["prior_work_exp_months"]),
                        int(row["applications_submitted"]),
                        int(row["interviews_scheduled"]),
                        float(row["job_portal_activity_score"]),
                        str(row["skills_json"]),
                        str(row["certifications_json"]),
                        str(row["projects_json"]),
                        now,
                    ),
                )
                student_db_id = cur.lastrowid

                loan_amt = float(row["loan_amount_usd"])
                rate = round(9.2 + (int(row["institute_tier"]) - 1) * 0.85 + (idx % 5) * 0.15, 2)
                tenure = 120 if loan_amt >= 40000 else 84
                moratorium = 24 if str(row["degree_level"]) in ("Masters", "MBA") else 12
                emi = _estimate_emi(loan_amt, rate, tenure)

                conn.execute(
                    """
                    INSERT INTO loans (
                        student_id, lender_id, loan_amount_usd, interest_rate,
                        tenure_months, moratorium_months, estimated_emi_usd, disbursement_year
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    (student_db_id, lender_id, loan_amt, rate, tenure, moratorium, emi, 2025 + (idx % 2)),
                )
            conn.commit()
    finally:
        conn.close()

    # Ensure every seeded student has a live ML prediction and initial career roadmap
    conn = get_connection()
    try:
        missing = conn.execute(
            """
            SELECT s.id FROM students s
            LEFT JOIN predictions p ON p.student_id = s.id
            WHERE p.id IS NULL
            """
        ).fetchall()
        missing_ids = [r["id"] for r in missing]
    finally:
        conn.close()

    for sid in missing_ids:
        pred = repredict_student(sid, model_name="lightgbm")
        conn = get_connection()
        try:
            now = datetime.now(timezone.utc).isoformat()
            for rec in pred["recommendations"]:
                conn.execute(
                    """
                    INSERT INTO career_roadmap_items (
                        student_id, title, category, impact_area, status, source, updated_at
                    ) VALUES (?, ?, ?, ?, 'pending', 'shap_auto', ?)
                    """,
                    (sid, rec["title"], rec["category"], rec["feature"], now),
                )
            conn.commit()
        finally:
            conn.close()
