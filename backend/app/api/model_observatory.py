
import io
import json

from pathlib import Path

import pandas as pd

from fastapi import (
    APIRouter,
    Depends,
    File,
    HTTPException,
    UploadFile,
)

from sqlalchemy.orm import Session

from backend.app.core.database import get_db

from backend.app.models.model_version import ModelVersion
from backend.app.models.customer import Customer
from backend.app.models.drift_analysis import DriftAnalysis
from backend.app.models.drift_alert import DriftAlert
from datetime import datetime, timezone

from backend.app.services.drift_detection_service import analyze_drift
from backend.app.services.drift_alert_service import generate_drift_alerts


router = APIRouter(
    prefix="/api/model-observatory",
    tags=["Model Observatory"],
)


PROJECT_ROOT = Path(__file__).resolve().parents[3]

METRICS_PATH = (
    PROJECT_ROOT
    / "backend"
    / "artifacts"
    / "training_metrics.json"
)


# --------------------------------------------------
# 1. MODEL OBSERVATORY OVERVIEW
# --------------------------------------------------

@router.get("/overview")
def get_model_observatory(
    db: Session = Depends(get_db),
):

    if not METRICS_PATH.exists():
        raise HTTPException(
            status_code=404,
            detail="Training metrics file was not found.",
        )

    try:
        with open(METRICS_PATH, "r") as file:
            training_data = json.load(file)

    except Exception as error:
        raise HTTPException(
            status_code=500,
            detail=f"Unable to read training metrics: {str(error)}",
        )

    model_versions = (
        db.query(ModelVersion)
        .order_by(ModelVersion.created_at.desc())
        .all()
    )

    versions = []

    for version in model_versions:
        versions.append({
            "id": version.id,
            "version_name": version.version_name,
            "algorithm": version.algorithm,
            "metrics": version.metrics,
            "is_active": version.is_active,
            "created_at": version.created_at,
        })

    selected_model = training_data.get("selected_model")

    selected_metrics = training_data.get(
        "selected_model_metrics",
        {},
    )

    model_comparison = training_data.get(
        "model_comparison",
        {},
    )

    return {
        "selected_model": selected_model,
        "selected_model_metrics": selected_metrics,
        "model_comparison": model_comparison,

        "training_information": {
            "dataset": training_data.get("dataset"),
            "total_records": training_data.get("total_records"),
            "training_records": training_data.get("training_records"),
            "testing_records": training_data.get("testing_records"),
            "trained_at": training_data.get("trained_at"),
        },

        "model_versions": versions,
        "total_model_versions": len(versions),
        "status": "success",
    }


# --------------------------------------------------
# 2. MODEL DRIFT DETECTION + DATABASE STORAGE
# --------------------------------------------------

@router.post("/drift/analyze")
async def detect_model_drift(
    dataset_id: int,
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
):
    """
    Compare incoming telecom CSV against PostgreSQL
    reference customers.

    Save the analysis and automatically generate alerts.
    """

    # Validate uploaded file.
    if not file.filename or not file.filename.lower().endswith(".csv"):
        raise HTTPException(
            status_code=400,
            detail="Please upload a valid CSV file.",
        )

    # Read uploaded CSV.
    try:
        file_content = await file.read()

        if not file_content:
            raise HTTPException(
                status_code=400,
                detail="Uploaded CSV file is empty.",
            )

        if len(file_content) > 10 * 1024 * 1024:
            raise HTTPException(
                status_code=413,
                detail="CSV file exceeds the 10 MB upload limit.",
            )

        incoming_df = pd.read_csv(
            io.BytesIO(file_content)
        )

    except HTTPException:
        raise

    except Exception as error:
        raise HTTPException(
            status_code=400,
            detail=f"Unable to read uploaded CSV: {str(error)}",
        )

    finally:
        await file.close()

    # Retrieve reference customers.
    reference_customers = (
        db.query(Customer)
        .filter(Customer.dataset_id == dataset_id)
        .all()
    )

    if not reference_customers:
        raise HTTPException(
            status_code=404,
            detail=f"No customers found for dataset ID {dataset_id}.",
        )

    # Convert database customers into DataFrame.
    reference_data = []

    for customer in reference_customers:
        reference_data.append({
            "tenure": customer.tenure_months,
            "MonthlyCharges": customer.monthly_charges,
            "TotalCharges": customer.total_charges,
            "Contract": customer.contract_type,
            "InternetService": customer.internet_service,
            "PaymentMethod": customer.payment_method,
        })

    reference_df = pd.DataFrame(reference_data)

    # Calculate drift.
    try:
        result = analyze_drift(
            reference_df=reference_df,
            incoming_df=incoming_df,
        )

    except ValueError as error:
        raise HTTPException(
            status_code=400,
            detail=str(error),
        )

    except Exception as error:
        raise HTTPException(
            status_code=500,
            detail=f"Drift analysis failed: {str(error)}",
        )

    # Save analysis and generate alerts in one transaction.
    try:
        drift_record = DriftAnalysis(
            dataset_id=dataset_id,
            incoming_filename=file.filename,
            reference_records=len(reference_df),
            incoming_records=len(incoming_df),
            overall_drift_level=result["overall_drift_level"],
            features_analyzed=len(result["features"]),
            drift_summary=result["drift_summary"],
            feature_results=result["features"],
            method=result.get(
                "method",
                "Population Stability Index (PSI)",
            ),
        )

        db.add(drift_record)

        # Generate database ID before creating linked alerts.
        db.flush()

        generated_alerts = generate_drift_alerts(
            db=db,
            analysis=drift_record,
        )

        # Save analysis and alerts together.
        db.commit()
        db.refresh(drift_record)

    except Exception as error:
        db.rollback()

        raise HTTPException(
            status_code=500,
            detail=(
                "Unable to save drift analysis and alerts: "
                f"{str(error)}"
            ),
        )

    # Return analysis and alert information.
    return {
        "analysis_id": drift_record.id,
        "created_at": drift_record.created_at,
        "alerts_generated": len(generated_alerts),

        "dataset_id": dataset_id,

        "reference_dataset": {
            "source": "PostgreSQL",
            "records": len(reference_df),
        },

        "incoming_dataset": {
            "filename": file.filename,
            "records": len(incoming_df),
        },

        **result,
    }


# --------------------------------------------------
# 3. DRIFT ANALYSIS HISTORY
# --------------------------------------------------

@router.get("/drift/history")
def get_drift_history(
    dataset_id: int,
    page: int = 1,
    page_size: int = 10,
    db: Session = Depends(get_db),
):
    """
    Retrieve previously saved drift analyses.
    Supports pagination and dataset filtering.
    """

    if page < 1:
        raise HTTPException(
            status_code=400,
            detail="Page must be greater than or equal to 1.",
        )

    if page_size < 1 or page_size > 100:
        raise HTTPException(
            status_code=400,
            detail="Page size must be between 1 and 100.",
        )

    query = (
        db.query(DriftAnalysis)
        .filter(DriftAnalysis.dataset_id == dataset_id)
    )

    total_records = query.count()

    analyses = (
        query
        .order_by(DriftAnalysis.created_at.desc())
        .offset((page - 1) * page_size)
        .limit(page_size)
        .all()
    )

    history = []

    for analysis in analyses:
        history.append({
            "analysis_id": analysis.id,
            "dataset_id": analysis.dataset_id,
            "incoming_filename": analysis.incoming_filename,
            "reference_records": analysis.reference_records,
            "incoming_records": analysis.incoming_records,
            "overall_drift_level": analysis.overall_drift_level,
            "features_analyzed": analysis.features_analyzed,
            "drift_summary": analysis.drift_summary,
            "features": analysis.feature_results,
            "method": analysis.method,
            "created_at": analysis.created_at,
        })

    return {
        "status": "success",
        "dataset_id": dataset_id,
        "total_analyses": total_records,
        "page": page,
        "page_size": page_size,
        "total_pages": (
            (total_records + page_size - 1) // page_size
        ),
        "history": history,
    }

# --------------------------------------------------
# 4. DRIFT ALERT LISTING
# --------------------------------------------------

@router.get("/drift/alerts")
def get_drift_alerts(
    dataset_id: int,
    status: str | None = None,
    severity: str | None = None,
    page: int = 1,
    page_size: int = 10,
    db: Session = Depends(get_db),
):
    """
    Retrieve and filter drift monitoring alerts.
    """

    if page < 1:
        raise HTTPException(
            status_code=400,
            detail="Page must be greater than or equal to 1.",
        )

    if page_size < 1 or page_size > 100:
        raise HTTPException(
            status_code=400,
            detail="Page size must be between 1 and 100.",
        )

    if status and status not in ("Active", "Acknowledged", "Resolved"):
        raise HTTPException(
            status_code=400,
            detail="Invalid alert status.",
        )

    if severity and severity not in ("Moderate", "High"):
        raise HTTPException(
            status_code=400,
            detail="Invalid alert severity.",
        )

    query = db.query(DriftAlert).filter(
        DriftAlert.dataset_id == dataset_id
    )

    if status:
        query = query.filter(DriftAlert.status == status)

    if severity:
        query = query.filter(DriftAlert.severity == severity)

    total_records = query.count()

    alerts = (
        query
        .order_by(DriftAlert.created_at.desc())
        .offset((page - 1) * page_size)
        .limit(page_size)
        .all()
    )

    alert_results = []

    for alert in alerts:
        alert_results.append({
            "id": alert.id,
            "analysis_id": alert.analysis_id,
            "dataset_id": alert.dataset_id,
            "feature_name": alert.feature_name,
            "psi_score": alert.psi_score,
            "severity": alert.severity,
            "message": alert.message,
            "status": alert.status,
            "created_at": alert.created_at,
            "acknowledged_at": alert.acknowledged_at,
            "resolved_at": alert.resolved_at,
        })

    return {
        "status": "success",
        "dataset_id": dataset_id,
        "total_alerts": total_records,
        "page": page,
        "page_size": page_size,
        "total_pages": (
            (total_records + page_size - 1) // page_size
        ),
        "alerts": alert_results,
    }

# --------------------------------------------------
# 5. OVERALL ALERT STATUS SYNCHRONIZATION
# --------------------------------------------------

def sync_overall_drift_alert(db: Session, analysis_id: int):
    """
    Keep the Overall Dataset alert synchronized with its feature alerts.

    Rules:
    - Active: at least one feature alert is Active.
    - Acknowledged: no feature alert is Active and at least one is Acknowledged.
    - Resolved: every feature alert is Resolved.
    """

    overall_alert = (
        db.query(DriftAlert)
        .filter(
            DriftAlert.analysis_id == analysis_id,
            DriftAlert.feature_name == "Overall Dataset",
        )
        .first()
    )

    if not overall_alert:
        return

    feature_alerts = (
        db.query(DriftAlert)
        .filter(
            DriftAlert.analysis_id == analysis_id,
            DriftAlert.feature_name != "Overall Dataset",
        )
        .all()
    )

    if not feature_alerts:
        return

    now = datetime.now(timezone.utc)

    if any(item.status == "Active" for item in feature_alerts):
        overall_alert.status = "Active"
        overall_alert.acknowledged_at = None
        overall_alert.resolved_at = None

    elif all(item.status == "Resolved" for item in feature_alerts):
        overall_alert.status = "Resolved"

        if overall_alert.acknowledged_at is None:
            overall_alert.acknowledged_at = now

        if overall_alert.resolved_at is None:
            overall_alert.resolved_at = now

    else:
        overall_alert.status = "Acknowledged"

        if overall_alert.acknowledged_at is None:
            overall_alert.acknowledged_at = now

        overall_alert.resolved_at = None


# --------------------------------------------------
# 6. ACKNOWLEDGE DRIFT ALERT
# --------------------------------------------------

@router.patch("/drift/alerts/{alert_id}/acknowledge")
def acknowledge_drift_alert(
    alert_id: int,
    db: Session = Depends(get_db),
):
    """
    Acknowledge an active alert.

    Acknowledging the Overall Dataset alert acknowledges all active
    feature alerts belonging to the same drift analysis.
    """

    alert = (
        db.query(DriftAlert)
        .filter(DriftAlert.id == alert_id)
        .first()
    )

    if not alert:
        raise HTTPException(
            status_code=404,
            detail="Drift alert not found.",
        )

    if alert.status != "Active":
        raise HTTPException(
            status_code=400,
            detail=f"Cannot acknowledge an alert with status {alert.status}.",
        )

    now = datetime.now(timezone.utc)

    try:
        if alert.feature_name == "Overall Dataset":
            feature_alerts = (
                db.query(DriftAlert)
                .filter(
                    DriftAlert.analysis_id == alert.analysis_id,
                    DriftAlert.feature_name != "Overall Dataset",
                    DriftAlert.status == "Active",
                )
                .all()
            )

            for feature_alert in feature_alerts:
                feature_alert.status = "Acknowledged"
                feature_alert.acknowledged_at = now
                feature_alert.resolved_at = None
        else:
            alert.status = "Acknowledged"
            alert.acknowledged_at = now
            alert.resolved_at = None

        sync_overall_drift_alert(db, alert.analysis_id)

        db.commit()
        db.refresh(alert)

    except Exception as error:
        db.rollback()
        raise HTTPException(
            status_code=500,
            detail=f"Unable to acknowledge alert: {str(error)}",
        )

    return {
        "status": "success",
        "message": "Drift alert acknowledged successfully.",
        "alert_id": alert.id,
        "alert_status": alert.status,
        "acknowledged_at": alert.acknowledged_at,
    }


# --------------------------------------------------
# 7. RESOLVE DRIFT ALERT
# --------------------------------------------------

@router.patch("/drift/alerts/{alert_id}/resolve")
def resolve_drift_alert(
    alert_id: int,
    db: Session = Depends(get_db),
):
    """
    Resolve an acknowledged alert.

    Resolving the Overall Dataset alert resolves all acknowledged
    feature alerts belonging to the same drift analysis.
    """

    alert = (
        db.query(DriftAlert)
        .filter(DriftAlert.id == alert_id)
        .first()
    )

    if not alert:
        raise HTTPException(
            status_code=404,
            detail="Drift alert not found.",
        )

    if alert.status != "Acknowledged":
        raise HTTPException(
            status_code=400,
            detail="Only acknowledged alerts can be resolved.",
        )

    now = datetime.now(timezone.utc)

    try:
        if alert.feature_name == "Overall Dataset":
            feature_alerts = (
                db.query(DriftAlert)
                .filter(
                    DriftAlert.analysis_id == alert.analysis_id,
                    DriftAlert.feature_name != "Overall Dataset",
                    DriftAlert.status == "Acknowledged",
                )
                .all()
            )

            for feature_alert in feature_alerts:
                feature_alert.status = "Resolved"
                feature_alert.resolved_at = now
        else:
            alert.status = "Resolved"
            alert.resolved_at = now

        sync_overall_drift_alert(db, alert.analysis_id)

        db.commit()
        db.refresh(alert)

    except Exception as error:
        db.rollback()
        raise HTTPException(
            status_code=500,
            detail=f"Unable to resolve alert: {str(error)}",
        )

    return {
        "status": "success",
        "message": "Drift alert resolved successfully.",
        "alert_id": alert.id,
        "alert_status": alert.status,
        "resolved_at": alert.resolved_at,
    }
