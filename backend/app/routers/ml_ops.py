"""ML Operations & What-If simulation endpoints for EduLens AI."""

from __future__ import annotations

import json
from typing import Any, Dict

from fastapi import APIRouter

from app.database import get_connection
from app.ml.predictor import predictor
from app.models import ActiveModelSwitch, WhatIfRequest
from app.services import get_active_model_name, repredict_all_demo_students

router = APIRouter(prefix="/api/ml", tags=["ML Ops & What-If"])


@router.get("/comparison")
def get_model_comparison() -> Dict[str, Any]:
    conn = get_connection()
    try:
        rows = conn.execute(
            """
            SELECT * FROM model_runs
            WHERE id IN (
                SELECT MAX(id) FROM model_runs GROUP BY model_name
            )
            ORDER BY model_name ASC
            """
        ).fetchall()

        models = {}
        active_model = "lightgbm"
        dataset_rows = 0
        trained_at = None

        for r in rows:
            item = dict(r)
            item["confusion_matrix"] = json.loads(item.pop("confusion_matrix_json"))
            item["feature_importance"] = json.loads(item.pop("feature_importance_json"))
            if item["is_active"] == 1:
                active_model = item["model_name"]
            dataset_rows = item["dataset_rows"]
            trained_at = item["trained_at"]
            models[item["model_name"]] = item

        return {
            "active_model": active_model,
            "dataset_rows": dataset_rows,
            "trained_at": trained_at,
            "models": models,
        }
    finally:
        conn.close()


@router.post("/active-model")
def switch_active_model(payload: ActiveModelSwitch) -> Dict[str, Any]:
    conn = get_connection()
    try:
        conn.execute("UPDATE model_runs SET is_active = 0")
        conn.execute(
            """
            UPDATE model_runs SET is_active = 1
            WHERE id = (SELECT MAX(id) FROM model_runs WHERE model_name = ?)
            """,
            (payload.model_name,),
        )
        conn.commit()
    finally:
        conn.close()

    updated = repredict_all_demo_students(model_name=payload.model_name)
    return {
        "active_model": payload.model_name,
        "repredicted_students": updated,
    }


@router.post("/what-if")
def run_what_if_simulation(payload: WhatIfRequest) -> Dict[str, Any]:
    record = payload.model_dump()
    model_name = record.pop("model_name", None) or get_active_model_name()
    return predictor.predict_one(record, model_name=model_name)
