"""Dataset management & live retraining endpoints for EduLens AI."""

from __future__ import annotations

import io
from typing import Any, Dict, Optional

import pandas as pd
from fastapi import APIRouter, File, HTTPException, Query, UploadFile

from app.ml.data_generator import TRAIN_CSV_PATH
from app.ml.predictor import predictor
from app.ml.trainer import train_and_persist
from app.models import DatasetRowPayload
from app.services import (
    get_active_model_name,
    repredict_all_demo_students,
    sync_model_runs_from_summary,
)

router = APIRouter(prefix="/api/dataset", tags=["Dataset Management"])


def _load_train_df() -> pd.DataFrame:
    if not TRAIN_CSV_PATH.exists():
        raise HTTPException(status_code=404, detail="Training dataset CSV not found")
    return pd.read_csv(TRAIN_CSV_PATH)


@router.get("/rows")
def list_dataset_rows(
    page: int = Query(1, ge=1),
    page_size: int = Query(25, ge=5, le=100),
    search: Optional[str] = None,
    field_of_study: Optional[str] = None,
    destination_country: Optional[str] = None,
) -> Dict[str, Any]:
    df = _load_train_df()

    if search:
        s = search.strip().lower()
        mask = (
            df["student_id"].astype(str).str.lower().str.contains(s, na=False)
            | df["field_of_study"].astype(str).str.lower().str.contains(s, na=False)
            | df["destination_country"].astype(str).str.lower().str.contains(s, na=False)
            | df["lender_name"].astype(str).str.lower().str.contains(s, na=False)
        )
        df = df[mask]

    if field_of_study and field_of_study != "All":
        df = df[df["field_of_study"] == field_of_study]
    if destination_country and destination_country != "All":
        df = df[df["destination_country"] == destination_country]

    total = int(len(df))
    start = (page - 1) * page_size
    end = start + page_size
    page_df = df.iloc[start:end]

    return {
        "total_rows": total,
        "page": page,
        "page_size": page_size,
        "summary": {
            "placed_3m_rate": round(float(df["placed_3m"].mean()), 4) if total else 0.0,
            "placed_6m_rate": round(float(df["placed_6m"].mean()), 4) if total else 0.0,
            "placed_12m_rate": round(float(df["placed_12m"].mean()), 4) if total else 0.0,
            "avg_cgpa": round(float(df["cgpa"].mean()), 2) if total else 0.0,
            "avg_salary_usd": round(float(df["starting_salary_usd"].mean()), 2) if total else 0.0,
        },
        "rows": page_df.to_dict(orient="records"),
    }


@router.post("/rows")
def add_dataset_row(payload: DatasetRowPayload) -> Dict[str, Any]:
    df = _load_train_df()
    data = payload.model_dump()
    if not data.get("student_id"):
        data["student_id"] = f"STU-{len(df) + 1:05d}"

    # Enforce monotonic targets on newly added row
    if data["placed_6m"] < data["placed_3m"]:
        data["placed_6m"] = data["placed_3m"]
    if data["placed_12m"] < data["placed_6m"]:
        data["placed_12m"] = data["placed_6m"]

    new_df = pd.concat([pd.DataFrame([data]), df], ignore_index=True)
    new_df.to_csv(TRAIN_CSV_PATH, index=False)
    return {"status": "added", "student_id": data["student_id"], "total_rows": int(len(new_df))}


@router.put("/rows/{student_id}")
def update_dataset_row(student_id: str, payload: DatasetRowPayload) -> Dict[str, Any]:
    df = _load_train_df()
    idx = df.index[df["student_id"] == student_id].tolist()
    if not idx:
        raise HTTPException(status_code=404, detail=f"Row {student_id} not found")

    data = payload.model_dump()
    data["student_id"] = student_id
    if data["placed_6m"] < data["placed_3m"]:
        data["placed_6m"] = data["placed_3m"]
    if data["placed_12m"] < data["placed_6m"]:
        data["placed_12m"] = data["placed_6m"]

    for col, val in data.items():
        if col in df.columns:
            df.loc[idx[0], col] = val

    df.to_csv(TRAIN_CSV_PATH, index=False)
    return {"status": "updated", "student_id": student_id, "total_rows": int(len(df))}


@router.delete("/rows/{student_id}")
def delete_dataset_row(student_id: str) -> Dict[str, Any]:
    df = _load_train_df()
    before = len(df)
    df = df[df["student_id"] != student_id]
    if len(df) == before:
        raise HTTPException(status_code=404, detail=f"Row {student_id} not found")
    df.to_csv(TRAIN_CSV_PATH, index=False)
    return {"status": "deleted", "student_id": student_id, "total_rows": int(len(df))}


@router.post("/upload")
async def upload_dataset_csv(file: UploadFile = File(...)) -> Dict[str, Any]:
    content = await file.read()
    try:
        new_df = pd.read_csv(io.BytesIO(content))
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"Invalid CSV file: {exc}") from exc

    required = {"cgpa", "backlogs", "degree_level", "field_of_study", "placed_3m", "placed_6m", "placed_12m", "starting_salary_usd"}
    missing = required - set(new_df.columns)
    if missing:
        raise HTTPException(status_code=400, detail=f"CSV missing required columns: {sorted(missing)}")

    new_df.to_csv(TRAIN_CSV_PATH, index=False)
    return {"status": "uploaded", "total_rows": int(len(new_df))}


@router.post("/retrain")
def retrain_models() -> Dict[str, Any]:
    active_model = get_active_model_name()
    summary = train_and_persist(TRAIN_CSV_PATH)
    predictor.load(force=True)
    sync_model_runs_from_summary(summary, active_model=active_model)
    repredicted = repredict_all_demo_students(model_name=active_model)
    return {
        "status": "retrained",
        "active_model": active_model,
        "repredicted_demo_students": repredicted,
        "summary": summary,
    }
