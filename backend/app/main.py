
import os

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from backend.app.api.datasets import router as datasets_router
from backend.app.api.customers import router as customers_router
from backend.app.api.analytics import router as analytics_router
from backend.app.api.predictions import router as predictions_router
from backend.app.api.retention import router as retention_router
from backend.app.api.explainability import router as explainability_router

from backend.app.api.model_observatory import (
    router as model_observatory_router,
)

from backend.app.api.auth import router as auth_router


app = FastAPI(
    title="ChurnIQ API",
    description="Customer Intelligence and Churn Prediction Platform",
    version="1.0.0",
)


# --------------------------------------------------
# CORS CONFIGURATION
# --------------------------------------------------

cors_origins = os.getenv(
    "CHURNIQ_CORS_ORIGINS",
    "http://localhost:5173,http://127.0.0.1:5173",
)

allowed_origins = [
    origin.strip().rstrip("/")
    for origin in cors_origins.split(",")
    if origin.strip()
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# --------------------------------------------------
# REGISTER API ROUTERS
# --------------------------------------------------

app.include_router(datasets_router)
app.include_router(customers_router)
app.include_router(analytics_router)
app.include_router(predictions_router)
app.include_router(retention_router)
app.include_router(explainability_router)
app.include_router(model_observatory_router)
app.include_router(auth_router)


# --------------------------------------------------
# ROOT ENDPOINT
# --------------------------------------------------

@app.get("/")
def root():
    return {
        "message": "Welcome to ChurnIQ API",
        "status": "running",
    }


# --------------------------------------------------
# HEALTH CHECK
# --------------------------------------------------

@app.get("/api/health")
def health_check():
    return {
        "status": "healthy",
        "service": "ChurnIQ Backend",
        "version": "1.0.0",
    }
