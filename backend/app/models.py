"""Pydantic schemas for EduLens AI API."""

from __future__ import annotations

from typing import List, Literal, Optional
from pydantic import BaseModel, Field


class StudentProfileUpdate(BaseModel):
    cgpa: Optional[float] = Field(None, ge=0.0, le=10.0)
    backlogs: Optional[int] = Field(None, ge=0, le=20)
    internships_count: Optional[int] = Field(None, ge=0, le=10)
    internship_performance_score: Optional[float] = Field(None, ge=0.0, le=10.0)
    certifications_count: Optional[int] = Field(None, ge=0, le=20)
    projects_count: Optional[int] = Field(None, ge=0, le=30)
    skills_match_score: Optional[float] = Field(None, ge=0.0, le=1.0)
    prior_work_exp_months: Optional[int] = Field(None, ge=0, le=120)
    applications_submitted: Optional[int] = Field(None, ge=0, le=500)
    interviews_scheduled: Optional[int] = Field(None, ge=0, le=100)
    job_portal_activity_score: Optional[float] = Field(None, ge=0.0, le=1.0)
    skills: Optional[List[str]] = None
    certifications: Optional[List[str]] = None
    projects: Optional[List[str]] = None


class WhatIfRequest(BaseModel):
    model_name: Literal["lightgbm", "xgboost"] = "lightgbm"
    cgpa: float = Field(..., ge=0.0, le=10.0)
    backlogs: int = Field(..., ge=0, le=20)
    degree_level: str
    field_of_study: str
    stem_designated: int = Field(..., ge=0, le=1)
    institute_tier: int = Field(..., ge=1, le=3)
    institute_placement_rate: float = Field(..., ge=0.0, le=1.0)
    destination_country: str
    industry_demand_index: float = Field(..., ge=0.0, le=1.0)
    macro_job_market_index: float = Field(..., ge=0.0, le=1.0)
    visa_friendliness_score: float = Field(..., ge=0.0, le=1.0)
    internships_count: int = Field(..., ge=0, le=10)
    internship_performance_score: float = Field(..., ge=0.0, le=10.0)
    certifications_count: int = Field(..., ge=0, le=20)
    projects_count: int = Field(..., ge=0, le=30)
    skills_match_score: float = Field(..., ge=0.0, le=1.0)
    prior_work_exp_months: int = Field(..., ge=0, le=120)
    applications_submitted: int = Field(..., ge=0, le=500)
    interviews_scheduled: int = Field(..., ge=0, le=100)
    job_portal_activity_score: float = Field(..., ge=0.0, le=1.0)
    loan_amount_usd: float = Field(..., ge=1000.0, le=300000.0)


class ActiveModelSwitch(BaseModel):
    model_name: Literal["lightgbm", "xgboost"]


class RoadmapItemCreate(BaseModel):
    title: str = Field(..., min_length=2, max_length=160)
    category: str = Field(..., min_length=2, max_length=60)
    impact_area: str = Field(default="Employability", max_length=80)


class RoadmapItemUpdate(BaseModel):
    status: Literal["pending", "in_progress", "completed"]


class DatasetRowPayload(BaseModel):
    student_id: Optional[str] = None
    cgpa: float = Field(..., ge=0.0, le=10.0)
    backlogs: int = Field(..., ge=0, le=20)
    degree_level: str
    field_of_study: str
    stem_designated: int = Field(..., ge=0, le=1)
    institute_tier: int = Field(..., ge=1, le=3)
    institute_placement_rate: float = Field(..., ge=0.0, le=1.0)
    destination_country: str
    industry_demand_index: float = Field(..., ge=0.0, le=1.0)
    macro_job_market_index: float = Field(..., ge=0.0, le=1.0)
    visa_friendliness_score: float = Field(..., ge=0.0, le=1.0)
    internships_count: int = Field(..., ge=0, le=10)
    internship_performance_score: float = Field(..., ge=0.0, le=10.0)
    certifications_count: int = Field(..., ge=0, le=20)
    projects_count: int = Field(..., ge=0, le=30)
    skills_match_score: float = Field(..., ge=0.0, le=1.0)
    prior_work_exp_months: int = Field(..., ge=0, le=120)
    applications_submitted: int = Field(..., ge=0, le=500)
    interviews_scheduled: int = Field(..., ge=0, le=100)
    job_portal_activity_score: float = Field(..., ge=0.0, le=1.0)
    loan_amount_usd: float = Field(..., ge=1000.0, le=300000.0)
    lender_name: str = "Prodigy Finance"
    placed_3m: int = Field(..., ge=0, le=1)
    placed_6m: int = Field(..., ge=0, le=1)
    placed_12m: int = Field(..., ge=0, le=1)
    starting_salary_usd: float = Field(..., ge=5000.0, le=500000.0)
