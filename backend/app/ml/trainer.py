"""ML training pipeline for EduLens AI.

Trains LightGBM and XGBoost on identical stratified 80/20 splits of
`students_dataset.csv`, computes classification & calibration metrics,
confusion matrices, feature importances, training time, and inference latency,
and persists the full model bundle locally.
"""

from __future__ import annotations

import json
import time
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Tuple

import joblib
import numpy as np
import pandas as pd
from lightgbm import LGBMClassifier, LGBMRegressor
from sklearn.compose import ColumnTransformer
from sklearn.metrics import (
    accuracy_score,
    brier_score_loss,
    confusion_matrix,
    f1_score,
    precision_score,
    r2_score,
    recall_score,
    roc_auc_score,
    root_mean_squared_error,
)
from sklearn.model_selection import train_test_split
from sklearn.preprocessing import OneHotEncoder
from xgboost import XGBClassifier, XGBRegressor

from app.ml.data_generator import TRAIN_CSV_PATH

ARTIFACTS_DIR = Path(__file__).resolve().parent / "artifacts"
BUNDLE_PATH = ARTIFACTS_DIR / "model_bundle.joblib"
METRICS_PATH = ARTIFACTS_DIR / "metrics.json"

NUMERIC_FEATURES = [
    "cgpa",
    "backlogs",
    "stem_designated",
    "institute_tier",
    "institute_placement_rate",
    "industry_demand_index",
    "macro_job_market_index",
    "visa_friendliness_score",
    "internships_count",
    "internship_performance_score",
    "certifications_count",
    "projects_count",
    "skills_match_score",
    "prior_work_exp_months",
    "applications_submitted",
    "interviews_scheduled",
    "job_portal_activity_score",
    "loan_amount_usd",
]

CATEGORICAL_FEATURES = [
    "degree_level",
    "field_of_study",
    "destination_country",
]

FEATURE_COLUMNS = NUMERIC_FEATURES + CATEGORICAL_FEATURES


def _build_preprocessor() -> ColumnTransformer:
    return ColumnTransformer(
        transformers=[
            ("num", "passthrough", NUMERIC_FEATURES),
            (
                "cat",
                OneHotEncoder(handle_unknown="ignore", sparse_output=False),
                CATEGORICAL_FEATURES,
            ),
        ],
        verbose_feature_names_out=False,
    )


def _train_single_family(
    family: str,
    X_train: np.ndarray,
    X_test: np.ndarray,
    df_train: pd.DataFrame,
    df_test: pd.DataFrame,
    feature_names: List[str],
) -> Dict[str, Any]:
    """Train 6m primary classifier, 3m|6m and 12m|~6m conditional models, and salary regressor."""
    y_train_6m = df_train["placed_6m"].values
    y_test_6m = df_test["placed_6m"].values

    if family == "lightgbm":
        clf_6m = LGBMClassifier(
            n_estimators=220,
            learning_rate=0.05,
            num_leaves=31,
            subsample=0.85,
            colsample_bytree=0.85,
            random_state=42,
            verbose=-1,
        )
        clf_3m_cond = LGBMClassifier(
            n_estimators=160,
            learning_rate=0.05,
            num_leaves=24,
            random_state=42,
            verbose=-1,
        )
        clf_12m_cond = LGBMClassifier(
            n_estimators=160,
            learning_rate=0.05,
            num_leaves=24,
            random_state=42,
            verbose=-1,
        )
        reg_salary = LGBMRegressor(
            n_estimators=220,
            learning_rate=0.05,
            num_leaves=31,
            random_state=42,
            verbose=-1,
        )
    elif family == "xgboost":
        clf_6m = XGBClassifier(
            n_estimators=220,
            learning_rate=0.05,
            max_depth=5,
            subsample=0.85,
            colsample_bytree=0.85,
            eval_metric="logloss",
            random_state=42,
            n_jobs=4,
        )
        clf_3m_cond = XGBClassifier(
            n_estimators=160,
            learning_rate=0.05,
            max_depth=4,
            eval_metric="logloss",
            random_state=42,
            n_jobs=4,
        )
        clf_12m_cond = XGBClassifier(
            n_estimators=160,
            learning_rate=0.05,
            max_depth=4,
            eval_metric="logloss",
            random_state=42,
            n_jobs=4,
        )
        reg_salary = XGBRegressor(
            n_estimators=220,
            learning_rate=0.05,
            max_depth=5,
            subsample=0.85,
            colsample_bytree=0.85,
            random_state=42,
            n_jobs=4,
        )
    else:
        raise ValueError(f"Unsupported model family: {family}")

    # Measure total training time for the family
    t0 = time.perf_counter()
    clf_6m.fit(X_train, y_train_6m)

    mask_placed_6m = y_train_6m == 1
    clf_3m_cond.fit(X_train[mask_placed_6m], df_train.loc[mask_placed_6m, "placed_3m"].values)

    mask_not_6m = y_train_6m == 0
    clf_12m_cond.fit(X_train[mask_not_6m], df_train.loc[mask_not_6m, "placed_12m"].values)

    reg_salary.fit(X_train, df_train["starting_salary_usd"].values)
    train_time_ms = round((time.perf_counter() - t0) * 1000.0, 2)

    # Measure inference latency on the test split (and per-sample ms)
    t1 = time.perf_counter()
    prob_6m_test = clf_6m.predict_proba(X_test)[:, 1]
    batch_latency_ms = (time.perf_counter() - t1) * 1000.0
    per_sample_latency_ms = round(batch_latency_ms / max(len(X_test), 1), 4)

    y_pred_6m = (prob_6m_test >= 0.5).astype(int)
    cm = confusion_matrix(y_test_6m, y_pred_6m).tolist()

    # Salary test metrics
    salary_pred_test = reg_salary.predict(X_test)
    salary_rmse = round(float(root_mean_squared_error(df_test["starting_salary_usd"].values, salary_pred_test)), 2)
    salary_r2 = round(float(r2_score(df_test["starting_salary_usd"].values, salary_pred_test)), 4)

    # Feature importances (normalized to sum to 1.0)
    raw_imp = np.asarray(clf_6m.feature_importances_, dtype=float)
    total_imp = raw_imp.sum() if raw_imp.sum() > 0 else 1.0
    norm_imp = raw_imp / total_imp
    fi_pairs = sorted(
        [{"feature": f, "importance": round(float(v), 5)} for f, v in zip(feature_names, norm_imp)],
        key=lambda x: x["importance"],
        reverse=True,
    )

    metrics = {
        "model_name": family,
        "accuracy": round(float(accuracy_score(y_test_6m, y_pred_6m)), 4),
        "precision_score": round(float(precision_score(y_test_6m, y_pred_6m, zero_division=0)), 4),
        "recall_score": round(float(recall_score(y_test_6m, y_pred_6m, zero_division=0)), 4),
        "f1_score": round(float(f1_score(y_test_6m, y_pred_6m, zero_division=0)), 4),
        "roc_auc": round(float(roc_auc_score(y_test_6m, prob_6m_test)), 4),
        "brier_score": round(float(brier_score_loss(y_test_6m, prob_6m_test)), 4),
        "train_time_ms": train_time_ms,
        "inference_latency_ms": per_sample_latency_ms,
        "confusion_matrix": cm,
        "feature_importance": fi_pairs[:12],
        "salary_rmse": salary_rmse,
        "salary_r2": salary_r2,
    }

    return {
        "models": {
            "clf_6m": clf_6m,
            "clf_3m_cond": clf_3m_cond,
            "clf_12m_cond": clf_12m_cond,
            "reg_salary": reg_salary,
        },
        "metrics": metrics,
    }


def train_and_persist(csv_path: Path | None = None) -> Dict[str, Any]:
    """Load training CSV, train LightGBM & XGBoost on identical splits, and save bundle."""
    path = csv_path or TRAIN_CSV_PATH
    df = pd.read_csv(path)

    df_train, df_test = train_test_split(
        df,
        test_size=0.20,
        random_state=42,
        stratify=df["placed_6m"],
    )

    preprocessor = _build_preprocessor()
    X_train = preprocessor.fit_transform(df_train[FEATURE_COLUMNS])
    X_test = preprocessor.transform(df_test[FEATURE_COLUMNS])
    feature_names = list(preprocessor.get_feature_names_out())

    lgbm_res = _train_single_family("lightgbm", X_train, X_test, df_train, df_test, feature_names)
    xgb_res = _train_single_family("xgboost", X_train, X_test, df_train, df_test, feature_names)

    trained_at = datetime.now(timezone.utc).isoformat()
    summary = {
        "trained_at": trained_at,
        "dataset_rows": int(len(df)),
        "train_rows": int(len(df_train)),
        "test_rows": int(len(df_test)),
        "feature_count": int(len(feature_names)),
        "models": {
            "lightgbm": lgbm_res["metrics"],
            "xgboost": xgb_res["metrics"],
        },
    }

    ARTIFACTS_DIR.mkdir(parents=True, exist_ok=True)
    bundle = {
        "preprocessor": preprocessor,
        "feature_names": feature_names,
        "lightgbm": lgbm_res["models"],
        "xgboost": xgb_res["models"],
        "summary": summary,
    }
    joblib.dump(bundle, BUNDLE_PATH)
    METRICS_PATH.write_text(json.dumps(summary, indent=2))
    return summary


if __name__ == "__main__":
    result = train_and_persist()
    print(json.dumps(result, indent=2))
