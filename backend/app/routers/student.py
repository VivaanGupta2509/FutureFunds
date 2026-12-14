"""Student portal endpoints for EduLens AI.

Strict privacy boundary: Student endpoints NEVER return risk classifications,
placement probabilities, prediction scores, SHAP numeric values, or lender
risk assessments.
"""

from __future__ import annotations

import json
from datetime import datetime, timezone
from typing import Any, Dict, List

from fastapi import APIRouter, HTTPException

from app.database import get_connection
from app.models import RoadmapItemCreate, RoadmapItemUpdate, StudentProfileUpdate
from app.services import repredict_student

router = APIRouter(prefix="/api/student", tags=["Student Portal"])


def _fetch_safe_student_view(student_id: int) -> Dict[str, Any]:
    conn = get_connection()
    try:
        row = conn.execute(
            """
            SELECT
                s.id, s.student_id, s.full_name, s.email,
                s.cgpa, s.backlogs, s.degree_level, s.field_of_study,
                s.stem_designated, s.institute_tier, s.destination_country,
                s.internships_count, s.internship_performance_score,
                s.certifications_count, s.projects_count, s.skills_match_score,
                s.prior_work_exp_months, s.applications_submitted,
                s.interviews_scheduled, s.job_portal_activity_score,
                s.skills_json, s.certifications_json, s.projects_json, s.updated_at,
                p.recommendations_json
            FROM students s
            JOIN predictions p ON p.student_id = s.id
            WHERE s.id = ?
            """,
            (student_id,),
        ).fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="Student not found")

        roadmap_rows = conn.execute(
            """
            SELECT id, title, category, impact_area, status, source, updated_at
            FROM career_roadmap_items
            WHERE student_id = ?
            ORDER BY CASE status WHEN 'in_progress' THEN 1 WHEN 'pending' THEN 2 ELSE 3 END, id ASC
            """,
            (student_id,),
        ).fetchall()

        return {
            "id": row["id"],
            "student_id": row["student_id"],
            "full_name": row["full_name"],
            "email": row["email"],
            "profile": {
                "cgpa": row["cgpa"],
                "backlogs": row["backlogs"],
                "degree_level": row["degree_level"],
                "field_of_study": row["field_of_study"],
                "stem_designated": row["stem_designated"],
                "institute_tier": row["institute_tier"],
                "destination_country": row["destination_country"],
                "internships_count": row["internships_count"],
                "internship_performance_score": row["internship_performance_score"],
                "certifications_count": row["certifications_count"],
                "projects_count": row["projects_count"],
                "skills_match_score": row["skills_match_score"],
                "prior_work_exp_months": row["prior_work_exp_months"],
                "applications_submitted": row["applications_submitted"],
                "interviews_scheduled": row["interviews_scheduled"],
                "job_portal_activity_score": row["job_portal_activity_score"],
                "skills": json.loads(row["skills_json"]),
                "certifications": json.loads(row["certifications_json"]),
                "projects": json.loads(row["projects_json"]),
                "updated_at": row["updated_at"],
            },
            "recommendations": json.loads(row["recommendations_json"]),
            "roadmap": [dict(r) for r in roadmap_rows],
        }
    finally:
        conn.close()


@router.get("/list")
def list_students_for_login() -> List[Dict[str, Any]]:
    conn = get_connection()
    try:
        rows = conn.execute(
            """
            SELECT id, student_id, full_name, degree_level, field_of_study, destination_country
            FROM students
            ORDER BY id ASC
            LIMIT 40
            """
        ).fetchall()
        return [dict(r) for r in rows]
    finally:
        conn.close()


@router.get("/{student_id}")
def get_student_portal(student_id: int) -> Dict[str, Any]:
    return _fetch_safe_student_view(student_id)


@router.put("/{student_id}/profile")
def update_student_profile(student_id: int, payload: StudentProfileUpdate) -> Dict[str, Any]:
    conn = get_connection()
    try:
        existing = conn.execute("SELECT * FROM students WHERE id = ?", (student_id,)).fetchone()
        if not existing:
            raise HTTPException(status_code=404, detail="Student not found")

        updates: Dict[str, Any] = {}
        scalar_fields = [
            "cgpa",
            "backlogs",
            "internships_count",
            "internship_performance_score",
            "certifications_count",
            "projects_count",
            "skills_match_score",
            "prior_work_exp_months",
            "applications_submitted",
            "interviews_scheduled",
            "job_portal_activity_score",
        ]
        for f in scalar_fields:
            val = getattr(payload, f)
            if val is not None:
                updates[f] = val

        if payload.skills is not None:
            updates["skills_json"] = json.dumps(payload.skills)
        if payload.certifications is not None:
            updates["certifications_json"] = json.dumps(payload.certifications)
            if payload.certifications_count is None:
                updates["certifications_count"] = len(payload.certifications)
        if payload.projects is not None:
            updates["projects_json"] = json.dumps(payload.projects)
            if payload.projects_count is None:
                updates["projects_count"] = len(payload.projects)

        if updates:
            updates["updated_at"] = datetime.now(timezone.utc).isoformat()
            set_clause = ", ".join(f"{k} = ?" for k in updates.keys())
            conn.execute(
                f"UPDATE students SET {set_clause} WHERE id = ?",
                (*updates.values(), student_id),
            )
            conn.commit()
    finally:
        conn.close()

    # Profile changes trigger fresh ML predictions & updated recommendations
    repredict_student(student_id)
    return _fetch_safe_student_view(student_id)


@router.post("/{student_id}/roadmap")
def add_roadmap_item(student_id: int, payload: RoadmapItemCreate) -> Dict[str, Any]:
    conn = get_connection()
    try:
        exists = conn.execute("SELECT id FROM students WHERE id = ?", (student_id,)).fetchone()
        if not exists:
            raise HTTPException(status_code=404, detail="Student not found")
        now = datetime.now(timezone.utc).isoformat()
        cur = conn.execute(
            """
            INSERT INTO career_roadmap_items (
                student_id, title, category, impact_area, status, source, updated_at
            ) VALUES (?, ?, ?, ?, 'pending', 'custom', ?)
            """,
            (student_id, payload.title, payload.category, payload.impact_area, now),
        )
        conn.commit()
        item = conn.execute("SELECT * FROM career_roadmap_items WHERE id = ?", (cur.lastrowid,)).fetchone()
        return dict(item)
    finally:
        conn.close()


@router.patch("/{student_id}/roadmap/{item_id}")
def update_roadmap_item(student_id: int, item_id: int, payload: RoadmapItemUpdate) -> Dict[str, Any]:
    conn = get_connection()
    try:
        now = datetime.now(timezone.utc).isoformat()
        cur = conn.execute(
            """
            UPDATE career_roadmap_items
            SET status = ?, updated_at = ?
            WHERE id = ? AND student_id = ?
            """,
            (payload.status, now, item_id, student_id),
        )
        if cur.rowcount == 0:
            raise HTTPException(status_code=404, detail="Roadmap item not found")
        conn.commit()
        item = conn.execute("SELECT * FROM career_roadmap_items WHERE id = ?", (item_id,)).fetchone()
        return dict(item)
    finally:
        conn.close()
