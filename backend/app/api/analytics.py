
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from sqlalchemy import func

from backend.app.core.database import get_db
from backend.app.models.customer import Customer
from backend.app.models.dataset import Dataset

router = APIRouter(
    prefix="/api/analytics",
    tags=["Analytics"],
)


@router.get("/overview")
def get_analytics_overview(
    dataset_id: int = Query(default=1, ge=1),
    db: Session = Depends(get_db),
):
    # Verify that the dataset exists
    dataset = db.query(Dataset).filter(
        Dataset.id == dataset_id
    ).first()

    if not dataset:
        raise HTTPException(
            status_code=404,
            detail="Dataset not found.",
        )

    # Total customers
    total_customers = db.query(func.count(Customer.id)).filter(
        Customer.dataset_id == dataset_id
    ).scalar() or 0

    # Churned customers
    churned_customers = db.query(func.count(Customer.id)).filter(
        Customer.dataset_id == dataset_id,
        Customer.churned.is_(True),
    ).scalar() or 0

    # Retained customers
    retained_customers = db.query(func.count(Customer.id)).filter(
        Customer.dataset_id == dataset_id,
        Customer.churned.is_(False),
    ).scalar() or 0

    # Customers with unknown churn status
    unknown_customers = total_customers - churned_customers - retained_customers

    # Churn rate
    churn_rate = (
        (churned_customers / total_customers) * 100
        if total_customers > 0
        else 0
    )

    # Average monthly charges
    average_monthly_charges = db.query(
        func.avg(Customer.monthly_charges)
    ).filter(
        Customer.dataset_id == dataset_id
    ).scalar()

    # Average customer tenure
    average_tenure = db.query(
        func.avg(Customer.tenure_months)
    ).filter(
        Customer.dataset_id == dataset_id
    ).scalar()

    # Churn distribution by contract type
    contract_results = db.query(
        Customer.contract_type,
        Customer.churned,
        func.count(Customer.id),
    ).filter(
        Customer.dataset_id == dataset_id
    ).group_by(
        Customer.contract_type,
        Customer.churned,
    ).all()

    contract_analysis = {}

    for contract, churn_status, count in contract_results:
        contract_name = contract or "Unknown"

        if contract_name not in contract_analysis:
            contract_analysis[contract_name] = {
                "contract_type": contract_name,
                "churned": 0,
                "retained": 0,
                "unknown": 0,
            }

        if churn_status is True:
            contract_analysis[contract_name]["churned"] = count
        elif churn_status is False:
            contract_analysis[contract_name]["retained"] = count
        else:
            contract_analysis[contract_name]["unknown"] = count

    # Churn distribution by payment method
    payment_results = db.query(
        Customer.payment_method,
        Customer.churned,
        func.count(Customer.id),
    ).filter(
        Customer.dataset_id == dataset_id
    ).group_by(
        Customer.payment_method,
        Customer.churned,
    ).all()

    payment_analysis = {}

    for payment_method, churn_status, count in payment_results:
        payment_name = payment_method or "Unknown"

        if payment_name not in payment_analysis:
            payment_analysis[payment_name] = {
                "payment_method": payment_name,
                "churned": 0,
                "retained": 0,
                "unknown": 0,
            }

        if churn_status is True:
            payment_analysis[payment_name]["churned"] = count
        elif churn_status is False:
            payment_analysis[payment_name]["retained"] = count
        else:
            payment_analysis[payment_name]["unknown"] = count

    # Customer tenure distribution
    tenure_results = db.query(
        Customer.tenure_months,
        Customer.churned,
        func.count(Customer.id),
    ).filter(
        Customer.dataset_id == dataset_id,
        Customer.tenure_months.isnot(None),
    ).group_by(
        Customer.tenure_months,
        Customer.churned,
    ).all()

    tenure_buckets = {
        "0-12 months": {"churned": 0, "retained": 0},
        "13-24 months": {"churned": 0, "retained": 0},
        "25-48 months": {"churned": 0, "retained": 0},
        "49-72 months": {"churned": 0, "retained": 0},
    }

    for tenure, churn_status, count in tenure_results:
        if tenure <= 12:
            bucket = "0-12 months"
        elif tenure <= 24:
            bucket = "13-24 months"
        elif tenure <= 48:
            bucket = "25-48 months"
        else:
            bucket = "49-72 months"

        if churn_status is True:
            tenure_buckets[bucket]["churned"] += count
        elif churn_status is False:
            tenure_buckets[bucket]["retained"] += count

    return {
        "dataset_id": dataset_id,
        "dataset_filename": dataset.filename,
        "overview": {
            "total_customers": total_customers,
            "churned_customers": churned_customers,
            "retained_customers": retained_customers,
            "unknown_customers": unknown_customers,
            "churn_rate": round(churn_rate, 2),
            "average_monthly_charges": (
                round(float(average_monthly_charges), 2)
                if average_monthly_charges is not None
                else 0
            ),
            "average_tenure_months": (
                round(float(average_tenure), 2)
                if average_tenure is not None
                else 0
            ),
        },
        "contract_analysis": list(contract_analysis.values()),
        "payment_analysis": list(payment_analysis.values()),
        "tenure_analysis": [
            {
                "tenure_range": bucket,
                **values,
            }
            for bucket, values in tenure_buckets.items()
        ],
    }
