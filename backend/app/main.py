"""FastAPI application entrypoint for EduLens AI."""

from __future__ import annotations

from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.routers import dataset, lender, ml_ops, student
from app.services import bootstrap_application


@asynccontextmanager
async def lifespan(_app: FastAPI):
    bootstrap_application()
    yield


app = FastAPI(
    title="EduLens AI API",
    description="ML-powered education loan monitoring and student employability platform",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:3000",
        "http://127.0.0.1:3000",
        "http://localhost:3001",
        "http://127.0.0.1:3001",
    ],
    allow_origin_regex=r"http://(localhost|127\.0\.0\.1)(:\d+)?",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(lender.router)
app.include_router(student.router)
app.include_router(ml_ops.router)
app.include_router(dataset.router)


@app.get("/api/health")
def health_check():
    return {"status": "ok", "service": "EduLens AI"}
