
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from sqlalchemy import func

from backend.app.core.database import get_db
from backend.app.models.customer import Customer
from backend.app.models.prediction import Prediction
from backend.app.services.prediction_service import generate_predictions


router = APIRouter(
    prefix="/api/predictions",
    tags=["Predictions"],
)


# --------------------------------------------------
# 1. GENERATE DATASET PREDICTIONS
# --------------------------------------------------

@router.post("/generate/{dataset_id}")
def generate_dataset_predictions(
    dataset_id: int,
    db: Session = Depends(get_db),
):
    try:
        return generate_predictions(
            dataset_id=dataset_id,
            db=db,
        )

    except ValueError as error:
        raise HTTPException(
            status_code=404,
            detail=str(error),
        )

    except FileNotFoundError as error:
        raise HTTPException(
            status_code=500,
            detail=str(error),
        )

    except Exception as error:
        db.rollback()

        raise HTTPException(
            status_code=500,
            detail=f"Prediction generation failed: {str(error)}",
        )


# --------------------------------------------------
# 2. GET PREDICTION DASHBOARD SUMMARY
# --------------------------------------------------

@router.get("/summary")
def get_prediction_summary(
    dataset_id: int = Query(1, ge=1),
    db: Session = Depends(get_db),
):

    # Find the latest prediction for every customer.
    latest_predictions = (
        db.query(
            Prediction.customer_id,
            func.max(Prediction.id).label("latest_id"),
        )
        .join(
            Customer,
            Customer.id == Prediction.customer_id,
        )
        .filter(
            Customer.dataset_id == dataset_id
        )
        .group_by(
            Prediction.customer_id
        )
        .subquery()
    )

    # Retrieve the latest saved prediction records.
    query = (
        db.query(Prediction)
        .join(
            latest_predictions,
            Prediction.id == latest_predictions.c.latest_id,
        )
    )

    total_customers = query.count()

    if total_customers == 0:
        raise HTTPException(
            status_code=404,
            detail="No predictions found for this dataset.",
        )

    # Calculate counts and average probabilities by risk level.
    risk_rows = (
        query
        .with_entities(
            Prediction.risk_level,
            func.count(Prediction.id),
            func.avg(Prediction.churn_probability),
        )
        .group_by(
            Prediction.risk_level
        )
        .all()
    )

    risk_distribution = {
        "High": {
            "count": 0,
            "average_probability": 0,
        },
        "Medium": {
            "count": 0,
            "average_probability": 0,
        },
        "Low": {
            "count": 0,
            "average_probability": 0,
        },
    }

    for risk, count, average in risk_rows:

        if risk not in risk_distribution:
            continue

        risk_distribution[risk] = {
            "count": count,
            "average_probability": round(
                float(average or 0),
                2,
            ),
        }

    # Count customers with churn probability >= 50%.
    predicted_churn = query.filter(
        Prediction.churn_probability >= 50
    ).count()

    # Calculate risk percentages.
    risk_percentages = {
        risk: round(
            values["count"] / total_customers * 100,
            2,
        )
        for risk, values in risk_distribution.items()
    }

    return {
        "dataset_id": dataset_id,
        "total_customers_scored": total_customers,
        "predicted_churn_customers": predicted_churn,
        "risk_distribution": risk_distribution,
        "risk_percentages": risk_percentages,
        "status": "success",
    }


# --------------------------------------------------
# 3. GET LATEST CUSTOMER PREDICTIONS
# --------------------------------------------------

@router.get("/")
def get_predictions(
    dataset_id: int = Query(1, ge=1),
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    risk_level: str | None = Query(None),
    search: str | None = Query(None),
    db: Session = Depends(get_db),
):

    # Find the latest prediction for each customer.
    latest_predictions = (
        db.query(
            Prediction.customer_id,
            func.max(Prediction.id).label("latest_id"),
        )
        .join(
            Customer,
            Customer.id == Prediction.customer_id,
        )
        .filter(
            Customer.dataset_id == dataset_id
        )
        .group_by(
            Prediction.customer_id
        )
        .subquery()
    )

    # Join latest predictions with customer records.
    query = (
        db.query(Prediction, Customer)
        .join(
            latest_predictions,
            Prediction.id == latest_predictions.c.latest_id,
        )
        .join(
            Customer,
            Customer.id == Prediction.customer_id,
        )
    )

    # Filter by risk level.
    if risk_level:

        allowed_levels = [
            "Low",
            "Medium",
            "High",
        ]

        if risk_level not in allowed_levels:
            raise HTTPException(
                status_code=400,
                detail="Risk level must be Low, Medium or High.",
            )

        query = query.filter(
            Prediction.risk_level == risk_level
        )

    # Search using customer external ID.
    if search:
        query = query.filter(
            Customer.external_id.ilike(
                f"%{search.strip()}%"
            )
        )

    total = query.count()

    # Retrieve paginated results.
    results = (
        query
        .order_by(
            Prediction.churn_probability.desc()
        )
        .offset(
            (page - 1) * page_size
        )
        .limit(page_size)
        .all()
    )

    predictions = []

    for prediction, customer in results:

        predictions.append({
            "prediction_id": prediction.id,
            "customer_id": customer.id,
            "external_id": customer.external_id,
            "tenure_months": customer.tenure_months,
            "monthly_charges": customer.monthly_charges,
            "contract_type": customer.contract_type,
            "internet_service": customer.internet_service,
            "payment_method": customer.payment_method,
            "actual_churn": customer.churned,
            "churn_probability": prediction.churn_probability,
            "risk_level": prediction.risk_level,
            "model_version_id": prediction.model_version_id,
            "predicted_at": prediction.predicted_at,
        })

    return {
        "dataset_id": dataset_id,
        "total_predictions": total,
        "page": page,
        "page_size": page_size,
        "total_pages": (total + page_size - 1) // page_size,
        "predictions": predictions,
    }
