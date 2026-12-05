
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from sqlalchemy import func

from backend.app.core.database import get_db
from backend.app.models.customer import Customer
from backend.app.models.prediction import Prediction


router = APIRouter(
    prefix="/api/customers",
    tags=["Customers"],
)


# --------------------------------------------------
# 1. GET CUSTOMER DIRECTORY
# --------------------------------------------------

@router.get("/")
def get_customers(
    dataset_id: int = Query(1, ge=1),
    search: str | None = Query(None),
    churned: bool | None = Query(None),
    contract_type: str | None = Query(None),
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    db: Session = Depends(get_db),
):

    query = db.query(Customer).filter(
        Customer.dataset_id == dataset_id
    )

    if search:
        query = query.filter(
            Customer.external_id.ilike(f"%{search.strip()}%")
        )

    if churned is not None:
        query = query.filter(
            Customer.churned == churned
        )

    if contract_type:
        query = query.filter(
            Customer.contract_type == contract_type
        )

    total = query.count()

    customers = (
        query
        .order_by(Customer.id)
        .offset((page - 1) * page_size)
        .limit(page_size)
        .all()
    )

    return {
        "dataset_id": dataset_id,
        "total_customers": total,
        "page": page,
        "page_size": page_size,
        "total_pages": (total + page_size - 1) // page_size,
        "customers": [
            {
                "id": customer.id,
                "external_id": customer.external_id,
                "tenure_months": customer.tenure_months,
                "monthly_charges": customer.monthly_charges,
                "total_charges": customer.total_charges,
                "contract_type": customer.contract_type,
                "internet_service": customer.internet_service,
                "payment_method": customer.payment_method,
                "churned": customer.churned,
            }
            for customer in customers
        ],
    }


# --------------------------------------------------
# 2. GET CUSTOMER 360 PROFILE
# --------------------------------------------------

@router.get("/{customer_id}/profile")
def get_customer_profile(
    customer_id: int,
    db: Session = Depends(get_db),
):

    # Retrieve the customer.
    customer = (
        db.query(Customer)
        .filter(Customer.id == customer_id)
        .first()
    )

    if not customer:
        raise HTTPException(
            status_code=404,
            detail="Customer not found.",
        )

    # Find the latest prediction for this customer.
    latest_prediction_id = (
        db.query(func.max(Prediction.id))
        .filter(
            Prediction.customer_id == customer_id
        )
        .scalar()
    )

    latest_prediction = None

    if latest_prediction_id is not None:

        latest_prediction = (
            db.query(Prediction)
            .filter(
                Prediction.id == latest_prediction_id
            )
            .first()
        )

    prediction_data = None

    if latest_prediction:

        prediction_data = {
            "prediction_id": latest_prediction.id,
            "churn_probability": latest_prediction.churn_probability,
            "risk_level": latest_prediction.risk_level,
            "model_version_id": latest_prediction.model_version_id,
            "predicted_at": latest_prediction.predicted_at,
        }

    return {
        "customer": {
            "id": customer.id,
            "dataset_id": customer.dataset_id,
            "external_id": customer.external_id,
            "tenure_months": customer.tenure_months,
            "monthly_charges": customer.monthly_charges,
            "total_charges": customer.total_charges,
            "contract_type": customer.contract_type,
            "internet_service": customer.internet_service,
            "payment_method": customer.payment_method,
            "actual_churn": customer.churned,
        },
        "prediction": prediction_data,
        "status": "success",
    }


# --------------------------------------------------
# 3. GET CUSTOMER BY ID
# --------------------------------------------------

@router.get("/{customer_id}")
def get_customer(
    customer_id: int,
    db: Session = Depends(get_db),
):

    customer = (
        db.query(Customer)
        .filter(Customer.id == customer_id)
        .first()
    )

    if not customer:
        raise HTTPException(
            status_code=404,
            detail="Customer not found.",
        )

    return {
        "id": customer.id,
        "dataset_id": customer.dataset_id,
        "external_id": customer.external_id,
        "tenure_months": customer.tenure_months,
        "monthly_charges": customer.monthly_charges,
        "total_charges": customer.total_charges,
        "contract_type": customer.contract_type,
        "internet_service": customer.internet_service,
        "payment_method": customer.payment_method,
        "churned": customer.churned,
    }
