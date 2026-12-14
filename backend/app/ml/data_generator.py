"""Synthetic dataset generator for EduLens AI.

Generates two separate, non-overlapping CSV datasets:
1. Training dataset (`students_dataset.csv`, 20,000 rows) for LightGBM & XGBoost training.
2. Demo cohort dataset (`demo_students.csv`, 120 rows) for the Lender & Student portals.
"""

from __future__ import annotations

import json
from pathlib import Path
from typing import Tuple

import numpy as np
import pandas as pd

DATA_DIR = Path(__file__).resolve().parents[2] / "data"
TRAIN_CSV_PATH = DATA_DIR / "students_dataset.csv"
DEMO_CSV_PATH = DATA_DIR / "demo_students.csv"

LENDERS = [
    "Prodigy Finance",
    "HDFC Credila",
    "Axis Bank Edu",
    "MPOWER Financing",
]

FIELDS_OF_STUDY = [
    "CS & AI",
    "Data Science",
    "Engineering",
    "Finance",
    "Management",
    "Healthcare",
]

DEGREE_LEVELS = ["Bachelors", "Masters", "MBA", "PhD"]
COUNTRIES = ["USA", "UK", "Canada", "Germany", "Australia", "India"]

SKILLS_BY_FIELD = {
    "CS & AI": ["Python", "TypeScript", "System Design", "PyTorch", "Cloud (AWS)", "Docker", "SQL", "FastAPI"],
    "Data Science": ["Python", "SQL", "Pandas", "Scikit-learn", "XGBoost", "Tableau", "Statistics", "Spark"],
    "Engineering": ["CAD", "MATLAB", "Python", "Embedded C", "Six Sigma", "Simulation", "Project Controls"],
    "Finance": ["Financial Modeling", "Valuation", "Excel VBA", "SQL", "Python", "Risk Analytics", "Bloomberg"],
    "Management": ["Product Strategy", "SQL", "Agile", "Market Research", "Stakeholder Mgmt", "Power BI"],
    "Healthcare": ["Biostatistics", "Clinical Data", "R", "Regulatory Affairs", "EHR Systems", "Epidemiology"],
}

CERTS_BY_FIELD = {
    "CS & AI": ["AWS Solutions Architect", "GCP Professional ML", "CKA Kubernetes", "Meta Backend Developer"],
    "Data Science": ["TensorFlow Developer", "Databricks Data Engineer", "Microsoft Power BI", "AWS ML Specialty"],
    "Engineering": ["PE Fundamentals", "Lean Six Sigma Green Belt", "AWS Cloud Practitioner", "PMP Prep"],
    "Finance": ["CFA Level I", "FRM Part I", "Bloomberg Market Concepts", "Financial Modeling & Valuation"],
    "Management": ["PSPO I", "PMP", "Google Project Management", "HubSpot Growth"],
    "Healthcare": ["HIPAA Compliance", "Clinical Research Coordinator", "SAS Clinical", "HL7 FHIR"],
}

FIRST_NAMES = [
    "Aarav", "Ananya", "Rohan", "Priya", "Vikram", "Sneha", "Kabir", "Meera",
    "Arjun", "Diya", "Siddharth", "Neha", "Aditya", "Kavya", "Rahul", "Ishita",
    "Nikhil", "Pooja", "Dev", "Riya", "Karan", "Tanya", "Varun", "Shreya",
]
LAST_NAMES = [
    "Sharma", "Patel", "Verma", "Nair", "Iyer", "Gupta", "Mehta", "Reddy",
    "Kapoor", "Joshi", "Malhotra", "Kulkarni", "Bhat", "Desai", "Sinha", "Rao",
]


def _sigmoid(x: np.ndarray) -> np.ndarray:
    return 1.0 / (1.0 + np.exp(-np.clip(x, -20.0, 20.0)))


def generate_records(n_rows: int, seed: int, id_prefix: str = "STU") -> pd.DataFrame:
    """Generate `n_rows` correlated synthetic student records."""
    rng = np.random.default_rng(seed)

    # 1. Institute tier & academic foundation
    institute_tier = rng.choice([1, 2, 3], size=n_rows, p=[0.22, 0.48, 0.30])
    tier_cgpa_mean = np.where(institute_tier == 1, 8.35, np.where(institute_tier == 2, 7.75, 7.15))
    cgpa = np.clip(rng.normal(tier_cgpa_mean, 0.72), 5.0, 9.95).round(2)

    # Backlogs negatively correlated with CGPA
    backlog_lam = np.clip(2.4 - 0.30 * (cgpa - 5.0), 0.08, 3.0)
    backlogs = np.clip(rng.poisson(backlog_lam), 0, 6).astype(int)

    degree_level = rng.choice(DEGREE_LEVELS, size=n_rows, p=[0.24, 0.56, 0.14, 0.06])
    field_of_study = rng.choice(
        FIELDS_OF_STUDY, size=n_rows, p=[0.28, 0.20, 0.18, 0.14, 0.12, 0.08]
    )
    stem_designated = np.where(
        np.isin(field_of_study, ["CS & AI", "Data Science", "Engineering"]),
        1,
        np.where(
            (field_of_study == "Healthcare") | ((field_of_study == "Finance") & (rng.random(n_rows) < 0.45)),
            1,
            0,
        ),
    )

    destination_country = rng.choice(
        COUNTRIES, size=n_rows, p=[0.34, 0.20, 0.18, 0.12, 0.10, 0.06]
    )

    # 2. Institute & macro indicators
    tier_place_base = np.where(institute_tier == 1, 0.87, np.where(institute_tier == 2, 0.74, 0.60))
    institute_placement_rate = np.clip(tier_place_base + rng.normal(0.0, 0.055, n_rows), 0.42, 0.97).round(3)

    field_demand_map = {
        "CS & AI": 0.84,
        "Data Science": 0.81,
        "Engineering": 0.73,
        "Finance": 0.69,
        "Management": 0.63,
        "Healthcare": 0.77,
    }
    country_macro_map = {
        "USA": 0.76,
        "UK": 0.68,
        "Canada": 0.71,
        "Germany": 0.75,
        "Australia": 0.72,
        "India": 0.74,
    }
    country_visa_map = {
        "USA": 0.58,
        "UK": 0.66,
        "Canada": 0.80,
        "Germany": 0.82,
        "Australia": 0.73,
        "India": 0.94,
    }

    industry_demand_base = np.array([field_demand_map[f] for f in field_of_study])
    industry_demand_index = np.clip(industry_demand_base + rng.normal(0.0, 0.07, n_rows), 0.35, 0.98).round(3)

    macro_base = np.array([country_macro_map[c] for c in destination_country])
    macro_job_market_index = np.clip(macro_base + rng.normal(0.0, 0.065, n_rows), 0.40, 0.96).round(3)

    visa_base = np.array([country_visa_map[c] for c in destination_country])
    visa_friendliness_score = np.clip(
        visa_base + 0.09 * stem_designated + rng.normal(0.0, 0.05, n_rows), 0.30, 0.97
    ).round(3)

    # 3. Experience, projects, certifications, skills
    intern_lam = np.clip(0.55 + 0.25 * (cgpa - 6.5) + np.where(institute_tier == 1, 0.35, 0.0), 0.2, 3.2)
    internships_count = np.clip(rng.poisson(intern_lam), 0, 4).astype(int)

    internship_performance_score = np.where(
        internships_count == 0,
        0.0,
        np.clip(5.8 + 0.35 * (cgpa - 6.5) + rng.normal(0.0, 1.0, n_rows), 3.0, 10.0),
    ).round(2)

    cert_lam = np.clip(1.4 + 0.22 * (cgpa - 7.0) + 0.25 * internships_count, 0.4, 5.0)
    certifications_count = np.clip(rng.poisson(cert_lam), 0, 8).astype(int)

    proj_base = np.where(np.isin(field_of_study, ["CS & AI", "Data Science", "Engineering"]), 3.4, 2.1)
    projects_count = np.clip(rng.poisson(np.clip(proj_base + 0.3 * (cgpa - 7.0), 0.6, 7.0)), 0, 10).astype(int)

    work_exp_mean = np.where(
        degree_level == "MBA",
        30.0,
        np.where(degree_level == "PhD", 22.0, np.where(degree_level == "Masters", 14.0, 3.0)),
    )
    prior_work_exp_months = np.clip(rng.normal(work_exp_mean, 10.5), 0, 60).round(0).astype(int)

    skills_raw = (
        0.28
        + 0.055 * (cgpa - 5.0)
        + 0.065 * internships_count
        + 0.025 * projects_count
        + 0.020 * certifications_count
        + 0.003 * prior_work_exp_months
        - 0.045 * backlogs
        + rng.normal(0.0, 0.075, n_rows)
    )
    skills_match_score = np.clip(skills_raw, 0.20, 0.99).round(3)

    # 4. Real-time application signals
    job_portal_activity_score = np.clip(
        0.35 + 0.30 * skills_match_score + rng.normal(0.0, 0.16, n_rows), 0.10, 1.00
    ).round(3)

    applications_submitted = np.clip(
        rng.normal(18 + 75 * job_portal_activity_score, 16.0), 2, 150
    ).round(0).astype(int)

    interview_rate = np.clip(
        0.02 + 0.11 * skills_match_score + 0.06 * industry_demand_index + 0.05 * institute_placement_rate,
        0.02,
        0.32,
    )
    interviews_scheduled = np.clip(
        rng.binomial(applications_submitted, interview_rate), 0, 22
    ).astype(int)

    # 5. Loan & lender context
    country_loan_base = {
        "USA": 62000,
        "UK": 48000,
        "Canada": 42000,
        "Germany": 24000,
        "Australia": 46000,
        "India": 18000,
    }
    degree_loan_mult = {"Bachelors": 0.92, "Masters": 1.05, "MBA": 1.32, "PhD": 0.72}
    tier_loan_mult = np.where(institute_tier == 1, 1.18, np.where(institute_tier == 2, 1.0, 0.86))
    loan_base = np.array([country_loan_base[c] for c in destination_country]) * np.array(
        [degree_loan_mult[d] for d in degree_level]
    ) * tier_loan_mult
    loan_amount_usd = np.clip(loan_base + rng.normal(0.0, 6500, n_rows), 10000, 120000).round(-2)
    lender_name = rng.choice(LENDERS, size=n_rows, p=[0.28, 0.30, 0.22, 0.20])

    # 6. Latent employability score & monotonic 3/6/12-month placement targets
    employability_z = (
        0.58 * (cgpa - 7.5)
        - 0.48 * backlogs
        + 0.45 * internships_count
        + 0.08 * internship_performance_score
        + 2.40 * (skills_match_score - 0.62)
        + 0.10 * projects_count
        + 0.09 * certifications_count
        + 0.14 * np.minimum(interviews_scheduled, 10)
        + 1.65 * (institute_placement_rate - 0.72)
        + 1.35 * (industry_demand_index - 0.72)
        + 1.05 * (macro_job_market_index - 0.72)
        + 0.90 * (visa_friendliness_score - 0.70)
        + 0.014 * prior_work_exp_months
        + 0.65 * (job_portal_activity_score - 0.55)
        + rng.normal(0.0, 0.85, n_rows)
    )

    # Sequential hazard formulation guarantees placed_3m <= placed_6m <= placed_12m
    p_3m = _sigmoid(-1.35 + 0.88 * employability_z)
    placed_3m = (rng.random(n_rows) < p_3m).astype(int)

    p_6m_given_not_3m = _sigmoid(-0.45 + 0.82 * employability_z)
    placed_6m = np.where(placed_3m == 1, 1, (rng.random(n_rows) < p_6m_given_not_3m).astype(int))

    p_12m_given_not_6m = _sigmoid(0.25 + 0.75 * employability_z)
    placed_12m = np.where(placed_6m == 1, 1, (rng.random(n_rows) < p_12m_given_not_6m).astype(int))

    # 7. Expected starting salary (USD)
    country_salary_base = {
        "USA": 88000,
        "UK": 56000,
        "Canada": 62000,
        "Germany": 60000,
        "Australia": 64000,
        "India": 22000,
    }
    field_salary_mult = {
        "CS & AI": 1.18,
        "Data Science": 1.14,
        "Engineering": 1.02,
        "Finance": 1.08,
        "Management": 0.98,
        "Healthcare": 1.00,
    }
    degree_sal_mult = {"Bachelors": 0.86, "Masters": 1.05, "MBA": 1.24, "PhD": 1.16}
    tier_sal_mult = np.where(institute_tier == 1, 1.16, np.where(institute_tier == 2, 1.00, 0.88))

    salary_base = (
        np.array([country_salary_base[c] for c in destination_country])
        * np.array([field_salary_mult[f] for f in field_of_study])
        * np.array([degree_sal_mult[d] for d in degree_level])
        * tier_sal_mult
    )
    salary_adj = (
        1.0
        + 0.045 * (cgpa - 7.5)
        + 0.18 * (skills_match_score - 0.65)
        + 0.025 * internships_count
        + 0.003 * prior_work_exp_months
        - 0.03 * backlogs
    )
    starting_salary_usd = np.clip(
        salary_base * salary_adj + rng.normal(0.0, 4200, n_rows), 12000, 210000
    ).round(-2)

    student_ids = [f"{id_prefix}-{i:05d}" for i in range(1, n_rows + 1)]

    df = pd.DataFrame(
        {
            "student_id": student_ids,
            "cgpa": cgpa,
            "backlogs": backlogs,
            "degree_level": degree_level,
            "field_of_study": field_of_study,
            "stem_designated": stem_designated,
            "institute_tier": institute_tier,
            "institute_placement_rate": institute_placement_rate,
            "destination_country": destination_country,
            "industry_demand_index": industry_demand_index,
            "macro_job_market_index": macro_job_market_index,
            "visa_friendliness_score": visa_friendliness_score,
            "internships_count": internships_count,
            "internship_performance_score": internship_performance_score,
            "certifications_count": certifications_count,
            "projects_count": projects_count,
            "skills_match_score": skills_match_score,
            "prior_work_exp_months": prior_work_exp_months,
            "applications_submitted": applications_submitted,
            "interviews_scheduled": interviews_scheduled,
            "job_portal_activity_score": job_portal_activity_score,
            "loan_amount_usd": loan_amount_usd,
            "lender_name": lender_name,
            "placed_3m": placed_3m,
            "placed_6m": placed_6m,
            "placed_12m": placed_12m,
            "starting_salary_usd": starting_salary_usd,
        }
    )
    return df


def enrich_demo_cohort(df: pd.DataFrame, seed: int = 2026) -> pd.DataFrame:
    """Attach realistic names, emails, skills, certifications, and projects for demo borrowers."""
    rng = np.random.default_rng(seed)
    out = df.copy()
    names = []
    emails = []
    skills_list = []
    certs_list = []
    projects_list = []

    for idx, row in out.iterrows():
        first = FIRST_NAMES[int(rng.integers(0, len(FIRST_NAMES)))]
        last = LAST_NAMES[int(rng.integers(0, len(LAST_NAMES)))]
        full_name = f"{first} {last}"
        names.append(full_name)
        emails.append(f"{first.lower()}.{last.lower()}.{idx + 1}@edulens-demo.edu")

        field = str(row["field_of_study"])
        pool_skills = SKILLS_BY_FIELD[field]
        n_skills = int(np.clip(round(3 + row["skills_match_score"] * 4), 2, len(pool_skills)))
        chosen_skills = rng.choice(pool_skills, size=n_skills, replace=False).tolist()
        skills_list.append(json.dumps(chosen_skills))

        pool_certs = CERTS_BY_FIELD[field]
        n_certs = int(min(int(row["certifications_count"]), len(pool_certs)))
        chosen_certs = rng.choice(pool_certs, size=n_certs, replace=False).tolist() if n_certs > 0 else []
        certs_list.append(json.dumps(chosen_certs))

        n_proj = int(row["projects_count"])
        proj_titles = [f"{field} Capstone Project #{p + 1}" for p in range(n_proj)]
        projects_list.append(json.dumps(proj_titles))

    out["full_name"] = names
    out["email"] = emails
    out["skills_json"] = skills_list
    out["certifications_json"] = certs_list
    out["projects_json"] = projects_list
    return out


def generate_all_datasets(train_rows: int = 20000, demo_rows: int = 120) -> Tuple[pd.DataFrame, pd.DataFrame]:
    """Generate and persist both the training CSV and the separate demo cohort CSV."""
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    train_df = generate_records(n_rows=train_rows, seed=42, id_prefix="STU")
    train_df.to_csv(TRAIN_CSV_PATH, index=False)

    demo_raw = generate_records(n_rows=demo_rows, seed=2026, id_prefix="DEMO")
    # Ensure balanced lender representation across the 4 lenders
    demo_raw["lender_name"] = [LENDERS[i % len(LENDERS)] for i in range(demo_rows)]
    demo_df = enrich_demo_cohort(demo_raw, seed=2026)
    demo_df.to_csv(DEMO_CSV_PATH, index=False)
    return train_df, demo_df


def validate_dataset(df: pd.DataFrame, name: str) -> dict:
    """Compute validation checks on distributions, correlations, and monotonicity."""
    monotonic_3_6 = bool((df["placed_6m"] >= df["placed_3m"]).all())
    monotonic_6_12 = bool((df["placed_12m"] >= df["placed_6m"]).all())
    null_count = int(df.isna().sum().sum())

    num_cols = [
        "cgpa", "backlogs", "internships_count", "skills_match_score",
        "interviews_scheduled", "institute_placement_rate",
        "industry_demand_index", "placed_6m", "starting_salary_usd",
    ]
    corr_with_6m = df[num_cols].corr()["placed_6m"].drop("placed_6m").round(3).to_dict()

    return {
        "name": name,
        "rows": int(len(df)),
        "columns": int(len(df.columns)),
        "null_values": null_count,
        "monotonic_3m_le_6m": monotonic_3_6,
        "monotonic_6m_le_12m": monotonic_6_12,
        "placement_rates": {
            "3m": round(float(df["placed_3m"].mean()), 4),
            "6m": round(float(df["placed_6m"].mean()), 4),
            "12m": round(float(df["placed_12m"].mean()), 4),
        },
        "salary_stats_usd": {
            "min": float(df["starting_salary_usd"].min()),
            "median": float(df["starting_salary_usd"].median()),
            "mean": round(float(df["starting_salary_usd"].mean()), 2),
            "max": float(df["starting_salary_usd"].max()),
        },
        "cgpa_stats": {
            "min": float(df["cgpa"].min()),
            "mean": round(float(df["cgpa"].mean()), 2),
            "max": float(df["cgpa"].max()),
        },
        "corr_with_placed_6m": corr_with_6m,
        "lender_counts": df["lender_name"].value_counts().to_dict(),
    }


if __name__ == "__main__":
    train_df, demo_df = generate_all_datasets()
    print(json.dumps({
        "training_dataset": validate_dataset(train_df, str(TRAIN_CSV_PATH)),
        "demo_dataset": validate_dataset(demo_df, str(DEMO_CSV_PATH)),
    }, indent=2))
