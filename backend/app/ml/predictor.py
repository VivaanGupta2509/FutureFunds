"""Inference, SHAP explainability, and student recommendation engine for EduLens AI."""

from __future__ import annotations

from typing import Any, Dict, List, Optional

import joblib
import numpy as np
import pandas as pd
import shap

from app.ml.trainer import BUNDLE_PATH, CATEGORICAL_FEATURES, FEATURE_COLUMNS

FEATURE_LABELS: Dict[str, str] = {
    "cgpa": "Academic CGPA",
    "backlogs": "Pending Backlogs",
    "stem_designated": "STEM Designation",
    "institute_tier": "Institute Tier",
    "institute_placement_rate": "Institute Placement Rate",
    "industry_demand_index": "Industry Hiring Demand",
    "macro_job_market_index": "Macro Job Market Climate",
    "visa_friendliness_score": "Post-Study Work Visa Support",
    "internships_count": "Completed Internships",
    "internship_performance_score": "Internship Performance",
    "certifications_count": "Industry Certifications",
    "projects_count": "Applied Projects",
    "skills_match_score": "Skills-to-Market Match",
    "prior_work_exp_months": "Prior Work Experience (Months)",
    "applications_submitted": "Job Applications Submitted",
    "interviews_scheduled": "Interviews Scheduled",
    "job_portal_activity_score": "Job Portal Activity",
    "loan_amount_usd": "Education Loan Amount (USD)",
    "degree_level": "Degree Level",
    "field_of_study": "Field of Study",
    "destination_country": "Study Destination",
}

RECOMMENDATION_TEMPLATES: Dict[str, Dict[str, str]] = {
    "skills_match_score": {
        "title": "Strengthen Core Role-Aligned Skills",
        "category": "Skills",
        "action": "Focus on in-demand technical and domain skills for your target roles and validate them through hands-on practice.",
    },
    "internships_count": {
        "title": "Gain Practical Internship Experience",
        "category": "Experience",
        "action": "Target a short-term industry internship, co-op, or research assistantship to build real-world work history.",
    },
    "internship_performance_score": {
        "title": "Document Internship Outcomes",
        "category": "Experience",
        "action": "Quantify your impact from past internships with measurable deliverables and request mentor recommendations.",
    },
    "projects_count": {
        "title": "Build Portfolio-Ready Capstone Projects",
        "category": "Portfolio",
        "action": "Ship 1–2 end-to-end applied projects with clean documentation and live demos aligned to your target industry.",
    },
    "certifications_count": {
        "title": "Earn a Recognized Industry Certification",
        "category": "Credentials",
        "action": "Complete a verified cloud, analytics, or domain certification valued by employers in your field.",
    },
    "interviews_scheduled": {
        "title": "Boost Interview Conversion Readiness",
        "category": "Interview Prep",
        "action": "Schedule mock technical and behavioral interviews and tailor your resume keywords to each role description.",
    },
    "applications_submitted": {
        "title": "Expand Structured Application Pipeline",
        "category": "Job Search",
        "action": "Set a consistent weekly target for tailored applications, alumni referrals, and career-fair networking.",
    },
    "job_portal_activity_score": {
        "title": "Increase Active Recruiter Visibility",
        "category": "Job Search",
        "action": "Refresh your LinkedIn and job portal profiles weekly and engage with hiring managers in your target domain.",
    },
    "cgpa": {
        "title": "Reinforce Academic Standing",
        "category": "Academics",
        "action": "Prioritize upcoming coursework and capstone grades to strengthen your academic transcript.",
    },
    "backlogs": {
        "title": "Clear Pending Academic Backlogs",
        "category": "Academics",
        "action": "Create a focused study plan to clear remaining backlogs before peak campus and off-campus recruiting cycles.",
    },
}


class ModelPredictor:
    """Loads persisted LightGBM/XGBoost models and serves predictions + SHAP."""

    def __init__(self) -> None:
        self._bundle: Optional[Dict[str, Any]] = None
        self._explainers: Dict[str, shap.TreeExplainer] = {}

    def load(self, force: bool = False) -> None:
        if self._bundle is not None and not force:
            return
        if not BUNDLE_PATH.exists():
            raise FileNotFoundError(f"Model bundle not found at {BUNDLE_PATH}. Train models first.")
        self._bundle = joblib.load(BUNDLE_PATH)
        self._explainers = {}

    def _get_explainer(self, model_name: str) -> shap.TreeExplainer:
        self.load()
        if model_name not in self._explainers:
            clf_6m = self._bundle[model_name]["clf_6m"]
            self._explainers[model_name] = shap.TreeExplainer(clf_6m)
        return self._explainers[model_name]

    def get_summary(self) -> Dict[str, Any]:
        self.load()
        return self._bundle["summary"]

    @staticmethod
    def classify_risk(prob_6m: float) -> str:
        if prob_6m < 0.50:
            return "High"
        if prob_6m < 0.75:
            return "Medium"
        return "Low"

    def _aggregate_shap(
        self,
        raw_shap: np.ndarray,
        feature_names: List[str],
        record: Dict[str, Any],
    ) -> List[Dict[str, Any]]:
        """Aggregate one-hot encoded categorical SHAP values back to base features."""
        grouped: Dict[str, float] = {}
        for fname, sval in zip(feature_names, raw_shap):
            base_name = fname
            for cat in CATEGORICAL_FEATURES:
                prefix = f"{cat}_"
                if fname.startswith(prefix):
                    base_name = cat
                    break
            grouped[base_name] = grouped.get(base_name, 0.0) + float(sval)

        drivers = []
        for feat, sval in grouped.items():
            drivers.append(
                {
                    "feature": feat,
                    "label": FEATURE_LABELS.get(feat, feat),
                    "value": record.get(feat),
                    "shap_value": round(float(sval), 4),
                    "impact": "positive" if sval >= 0 else "negative",
                }
            )
        drivers.sort(key=lambda d: abs(d["shap_value"]), reverse=True)
        return drivers

    @staticmethod
    def build_student_recommendations(
        shap_drivers: List[Dict[str, Any]],
        record: Dict[str, Any],
    ) -> List[Dict[str, str]]:
        """Generate supportive, non-scoring recommendations from negative SHAP drivers."""
        recs: List[Dict[str, str]] = []
        seen = set()

        # Prioritize actionable features that have negative SHAP impact
        for drv in shap_drivers:
            feat = drv["feature"]
            if drv["shap_value"] < 0 and feat in RECOMMENDATION_TEMPLATES and feat not in seen:
                tpl = RECOMMENDATION_TEMPLATES[feat]
                recs.append(
                    {
                        "feature": feat,
                        "title": tpl["title"],
                        "category": tpl["category"],
                        "action": tpl["action"],
                        "priority": "High" if len(recs) < 2 else "Medium",
                    }
                )
                seen.add(feat)
            if len(recs) >= 4:
                break

        # Ensure at least 3 supportive recommendations even for strong profiles
        fallback_order = [
            "skills_match_score",
            "projects_count",
            "certifications_count",
            "interviews_scheduled",
        ]
        for feat in fallback_order:
            if len(recs) >= 3:
                break
            if feat not in seen:
                # Skip backlogs if student has 0 backlogs
                if feat == "backlogs" and int(record.get("backlogs", 0)) == 0:
                    continue
                tpl = RECOMMENDATION_TEMPLATES[feat]
                recs.append(
                    {
                        "feature": feat,
                        "title": tpl["title"],
                        "category": tpl["category"],
                        "action": tpl["action"],
                        "priority": "Growth",
                    }
                )
                seen.add(feat)

        return recs

    def predict_one(
        self,
        record: Dict[str, Any],
        model_name: str = "lightgbm",
    ) -> Dict[str, Any]:
        """Predict monotonic 3/6/12m probabilities, salary range, risk tier, SHAP, and recs."""
        self.load()
        if model_name not in ("lightgbm", "xgboost"):
            raise ValueError(f"Unsupported model_name: {model_name}")

        preprocessor = self._bundle["preprocessor"]
        feature_names = self._bundle["feature_names"]
        models = self._bundle[model_name]
        salary_rmse = float(self._bundle["summary"]["models"][model_name]["salary_rmse"])

        row_df = pd.DataFrame([{col: record[col] for col in FEATURE_COLUMNS}])
        X = preprocessor.transform(row_df)

        prob_6m = float(models["clf_6m"].predict_proba(X)[0, 1])
        h_3 = float(models["clf_3m_cond"].predict_proba(X)[0, 1])
        h_12 = float(models["clf_12m_cond"].predict_proba(X)[0, 1])

        # Monotonicity guaranteed: 0 <= prob_3m <= prob_6m <= prob_12m <= 1
        prob_3m = float(np.clip(prob_6m * h_3, 0.0, prob_6m))
        prob_12m = float(np.clip(prob_6m + (1.0 - prob_6m) * h_12, prob_6m, 1.0))

        pred_salary = float(models["reg_salary"].predict(X)[0])
        salary_min = float(max(10000.0, round(pred_salary - salary_rmse, -2)))
        salary_max = float(round(pred_salary + salary_rmse, -2))

        # SHAP values for positive class (placement within 6 months)
        explainer = self._get_explainer(model_name)
        shap_out = explainer.shap_values(X)
        if isinstance(shap_out, list):
            raw_shap = np.asarray(shap_out[1][0], dtype=float)
        elif shap_out.ndim == 3:
            raw_shap = np.asarray(shap_out[0, :, 1], dtype=float)
        else:
            raw_shap = np.asarray(shap_out[0], dtype=float)

        shap_drivers = self._aggregate_shap(raw_shap, feature_names, record)
        recs = self.build_student_recommendations(shap_drivers, record)

        return {
            "model_name": model_name,
            "prob_3m": round(prob_3m, 4),
            "prob_6m": round(prob_6m, 4),
            "prob_12m": round(prob_12m, 4),
            "risk_tier": self.classify_risk(prob_6m),
            "expected_salary_usd": round(pred_salary, -2),
            "expected_salary_min": salary_min,
            "expected_salary_max": salary_max,
            "shap_drivers": shap_drivers[:10],
            "recommendations": recs,
        }


predictor = ModelPredictor()
