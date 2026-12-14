"""Lender portal endpoints for EduLens AI."""

from __future__ import annotations

import json
from typing import Any, Dict, List

from fastapi import APIRouter, HTTPException

from app.database import get_connection
from app.services import get_active_model_name

router = APIRouter(prefix="/api/lender", tags=["Lender Portal"])


@router.get("/list")
def list_lenders() -> List[Dict[str, Any]]:
    conn = get_connection()
    try:
        rows = conn.execute(
            """
            SELECT l.*, COUNT(s.id) AS borrower_count,
                   COALESCE(SUM(lo.loan_amount_usd), 0) AS portfolio_exposure_usd
            FROM lenders l
            LEFT JOIN students s ON s.lender_id = l.id
            LEFT JOIN loans lo ON lo.student_id = s.id
            GROUP BY l.id
            ORDER BY l.id
            """
        ).fetchall()
        return [dict(r) for r in rows]
    finally:
        conn.close()


@router.get("/{lender_id}/dashboard")
def get_lender_dashboard(lender_id: int) -> Dict[str, Any]:
    conn = get_connection()
    try:
        lender = conn.execute("SELECT * FROM lenders WHERE id = ?", (lender_id,)).fetchone()
        if not lender:
            raise HTTPException(status_code=404, detail="Lender not found")

        rows = conn.execute(
            """
            SELECT
                s.id, s.student_id, s.full_name, s.email, s.cgpa, s.backlogs,
                s.degree_level, s.field_of_study, s.stem_designated,
                s.institute_tier, s.destination_country,
                s.internships_count, s.certifications_count, s.projects_count,
                s.skills_match_score, s.applications_submitted, s.interviews_scheduled,
                lo.loan_amount_usd, lo.interest_rate, lo.tenure_months,
                lo.moratorium_months, lo.estimated_emi_usd, lo.disbursement_year,
                p.model_name, p.prob_3m, p.prob_6m, p.prob_12m, p.risk_tier,
                p.expected_salary_usd, p.expected_salary_min, p.expected_salary_max
            FROM students s
            JOIN loans lo ON lo.student_id = s.id
            JOIN predictions p ON p.student_id = s.id
            WHERE s.lender_id = ?
            ORDER BY
                CASE p.risk_tier WHEN 'High' THEN 1 WHEN 'Medium' THEN 2 ELSE 3 END,
                p.prob_6m ASC
            """,
            (lender_id,),
        ).fetchall()

        borrowers = [dict(r) for r in rows]
        total = len(borrowers)
        total_exposure = sum(b["loan_amount_usd"] for b in borrowers)
        high_risk = [b for b in borrowers if b["risk_tier"] == "High"]
        med_risk = [b for b in borrowers if b["risk_tier"] == "Medium"]
        low_risk = [b for b in borrowers if b["risk_tier"] == "Low"]

        at_risk_exposure = sum(b["loan_amount_usd"] for b in high_risk)
        avg_prob_3m = round(sum(b["prob_3m"] for b in borrowers) / total, 4) if total else 0.0
        avg_prob_6m = round(sum(b["prob_6m"] for b in borrowers) / total, 4) if total else 0.0
        avg_prob_12m = round(sum(b["prob_12m"] for b in borrowers) / total, 4) if total else 0.0
        avg_salary = round(sum(b["expected_salary_usd"] for b in borrowers) / total, 2) if total else 0.0

        # Group risk counts by field_of_study
        field_map: Dict[str, Dict[str, Any]] = {}
        for b in borrowers:
            f = b["field_of_study"]
            if f not in field_map:
                field_map[f] = {"field": f, "High": 0, "Medium": 0, "Low": 0, "total": 0}
            field_map[f][b["risk_tier"]] += 1
            field_map[f]["total"] += 1

        return {
            "lender": dict(lender),
            "active_model": get_active_model_name(),
            "stats": {
                "total_borrowers": total,
                "total_exposure_usd": round(total_exposure, 2),
                "avg_loan_usd": round(total_exposure / total, 2) if total else 0.0,
                "at_risk_exposure_usd": round(at_risk_exposure, 2),
                "high_risk_count": len(high_risk),
                "medium_risk_count": len(med_risk),
                "low_risk_count": len(low_risk),
                "avg_prob_3m": avg_prob_3m,
                "avg_prob_6m": avg_prob_6m,
                "avg_prob_12m": avg_prob_12m,
                "avg_expected_salary_usd": avg_salary,
            },
            "risk_by_field": list(field_map.values()),
            "borrowers": borrowers,
        }
    finally:
        conn.close()


@router.get("/student/{student_id}")
def get_lender_student_detail(student_id: int) -> Dict[str, Any]:
    conn = get_connection()
    try:
        row = conn.execute(
            """
            SELECT
                s.*, l.name AS lender_name,
                lo.loan_amount_usd, lo.interest_rate, lo.tenure_months,
                lo.moratorium_months, lo.estimated_emi_usd, lo.disbursement_year,
                p.model_name, p.prob_3m, p.prob_6m, p.prob_12m, p.risk_tier,
                p.expected_salary_usd, p.expected_salary_min, p.expected_salary_max,
                p.shap_values_json, p.updated_at AS prediction_updated_at
            FROM students s
            JOIN lenders l ON l.id = s.lender_id
            JOIN loans lo ON lo.student_id = s.id
            JOIN predictions p ON p.student_id = s.id
            WHERE s.id = ?
            """,
            (student_id,),
        ).fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="Student not found")

        data = dict(row)
        data["skills"] = json.loads(data.pop("skills_json"))
        data["certifications"] = json.loads(data.pop("certifications_json"))
        data["projects"] = json.loads(data.pop("projects_json"))
        data["shap_drivers"] = json.loads(data.pop("shap_values_json"))
        return data
    finally:
        conn.close()
