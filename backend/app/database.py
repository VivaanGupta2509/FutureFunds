"""SQLite database connection and schema initialization for EduLens AI."""

from __future__ import annotations

import sqlite3
from pathlib import Path

DB_PATH = Path(__file__).resolve().parents[1] / "data" / "edulens.db"


def get_connection() -> sqlite3.Connection:
    DB_PATH.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(DB_PATH, check_same_thread=False)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON;")
    return conn


def init_db() -> None:
    conn = get_connection()
    try:
        conn.executescript(
            """
            CREATE TABLE IF NOT EXISTS lenders (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT UNIQUE NOT NULL,
                code TEXT UNIQUE NOT NULL,
                description TEXT NOT NULL,
                total_capital_usd REAL NOT NULL
            );

            CREATE TABLE IF NOT EXISTS students (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                student_id TEXT UNIQUE NOT NULL,
                full_name TEXT NOT NULL,
                email TEXT NOT NULL,
                lender_id INTEGER NOT NULL REFERENCES lenders(id),
                cgpa REAL NOT NULL,
                backlogs INTEGER NOT NULL,
                degree_level TEXT NOT NULL,
                field_of_study TEXT NOT NULL,
                stem_designated INTEGER NOT NULL,
                institute_tier INTEGER NOT NULL,
                institute_placement_rate REAL NOT NULL,
                destination_country TEXT NOT NULL,
                industry_demand_index REAL NOT NULL,
                macro_job_market_index REAL NOT NULL,
                visa_friendliness_score REAL NOT NULL,
                internships_count INTEGER NOT NULL,
                internship_performance_score REAL NOT NULL,
                certifications_count INTEGER NOT NULL,
                projects_count INTEGER NOT NULL,
                skills_match_score REAL NOT NULL,
                prior_work_exp_months INTEGER NOT NULL,
                applications_submitted INTEGER NOT NULL,
                interviews_scheduled INTEGER NOT NULL,
                job_portal_activity_score REAL NOT NULL,
                skills_json TEXT NOT NULL,
                certifications_json TEXT NOT NULL,
                projects_json TEXT NOT NULL,
                updated_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS loans (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                student_id INTEGER UNIQUE NOT NULL REFERENCES students(id) ON DELETE CASCADE,
                lender_id INTEGER NOT NULL REFERENCES lenders(id),
                loan_amount_usd REAL NOT NULL,
                interest_rate REAL NOT NULL,
                tenure_months INTEGER NOT NULL,
                moratorium_months INTEGER NOT NULL,
                estimated_emi_usd REAL NOT NULL,
                disbursement_year INTEGER NOT NULL
            );

            CREATE TABLE IF NOT EXISTS predictions (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                student_id INTEGER UNIQUE NOT NULL REFERENCES students(id) ON DELETE CASCADE,
                model_name TEXT NOT NULL,
                prob_3m REAL NOT NULL,
                prob_6m REAL NOT NULL,
                prob_12m REAL NOT NULL,
                risk_tier TEXT NOT NULL,
                expected_salary_usd REAL NOT NULL,
                expected_salary_min REAL NOT NULL,
                expected_salary_max REAL NOT NULL,
                shap_values_json TEXT NOT NULL,
                recommendations_json TEXT NOT NULL,
                updated_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS model_runs (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                model_name TEXT NOT NULL,
                accuracy REAL NOT NULL,
                precision_score REAL NOT NULL,
                recall_score REAL NOT NULL,
                f1_score REAL NOT NULL,
                roc_auc REAL NOT NULL,
                brier_score REAL NOT NULL,
                train_time_ms REAL NOT NULL,
                inference_latency_ms REAL NOT NULL,
                confusion_matrix_json TEXT NOT NULL,
                feature_importance_json TEXT NOT NULL,
                salary_rmse REAL NOT NULL,
                salary_r2 REAL NOT NULL,
                dataset_rows INTEGER NOT NULL,
                is_active INTEGER NOT NULL DEFAULT 0,
                trained_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS career_roadmap_items (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                student_id INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
                title TEXT NOT NULL,
                category TEXT NOT NULL,
                impact_area TEXT NOT NULL,
                status TEXT NOT NULL DEFAULT 'pending',
                source TEXT NOT NULL DEFAULT 'shap_auto',
                updated_at TEXT NOT NULL
            );
            """
        )
        conn.commit()
    finally:
        conn.close()
