
from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session
from sqlalchemy import func, desc

from backend.app.core.database import get_db
from backend.app.models.customer import Customer
from backend.app.models.prediction import Prediction
from backend.app.models.retention_action import RetentionAction


router = APIRouter(
    prefix="/api/retention",
    tags=["Retention Studio"],
)


# --------------------------------------------------
# REQUEST SCHEMAS
# --------------------------------------------------

class RetentionActionCreate(BaseModel):
    customer_id: int
    prediction_id: int | None = None
    action_type: str = Field(min_length=1, max_length=100)
    recommendation: str = Field(min_length=1, max_length=500)
    estimated_cost: float | None = Field(default=None, ge=0)


class RetentionStatusUpdate(BaseModel):
    status: str = Field(min_length=1, max_length=30)


# --------------------------------------------------
# RECOMMENDATION ENGINE
# --------------------------------------------------

def generate_recommendation(customer: Customer, prediction: Prediction):
    """
    Generate transparent, rule-based retention suggestions.
    These are suggestions, not proven causal interventions.
    """

    if customer.contract_type == "Month-to-month":
        return {
            "action_type": "Contract Upgrade",
            "recommendation": (
                "Offer a suitable one-year or two-year contract plan "
                "with a clear explanation of the available benefits."
            ),
        }

    if customer.tenure_months <= 12:
        return {
            "action_type": "Onboarding Support",
            "recommendation": (
                "Offer a proactive onboarding check-in and help the customer "
                "understand the services included in their plan."
            ),
        }

    if customer.payment_method == "Electronic check":
        return {
            "action_type": "Payment Assistance",
            "recommendation": (
                "Explain available automatic payment options and offer help "
                "setting up a convenient payment method."
            ),
        }

    if customer.monthly_charges >= 80:
        return {
            "action_type": "Personalized Plan Review",
            "recommendation": (
                "Review the customer's current plan and explain whether "
                "a more suitable package is available."
            ),
        }

    return {
        "action_type": "Customer Engagement",
        "recommendation": (
            "Schedule a customer satisfaction check-in and ask whether "
            "the current service meets their needs."
        ),
    }


# --------------------------------------------------
# RETENTION SUMMARY
# --------------------------------------------------

@router.get("/summary")
def get_retention_summary(
    dataset_id: int = Query(..., ge=1),
    db: Session = Depends(get_db),
):
    total_actions = (
        db.query(func.count(RetentionAction.id))
        .join(Customer, RetentionAction.customer_id == Customer.id)
        .filter(Customer.dataset_id == dataset_id)
        .scalar()
        or 0
    )

    status_rows = (
        db.query(
            RetentionAction.status,
            func.count(RetentionAction.id),
        )
        .join(Customer, RetentionAction.customer_id == Customer.id)
        .filter(Customer.dataset_id == dataset_id)
        .group_by(RetentionAction.status)
        .all()
    )

    status_counts = {
        status: count for status, count in status_rows
    }

    high_risk_customers = (
        db.query(func.count(func.distinct(Prediction.customer_id)))
        .join(Customer, Prediction.customer_id == Customer.id)
        .filter(
            Customer.dataset_id == dataset_id,
            Prediction.risk_level == "High",
        )
        .scalar()
        or 0
    )

    return {
        "dataset_id": dataset_id,
        "high_risk_customers": high_risk_customers,
        "total_actions": total_actions,
        "proposed_actions": status_counts.get("proposed", 0),
        "accepted_actions": status_counts.get("accepted", 0),
        "completed_actions": status_counts.get("completed", 0),
        "status": "success",
    }


# --------------------------------------------------
# RETENTION RECOMMENDATIONS
# --------------------------------------------------

@router.get("/recommendations")
def get_retention_recommendations(
    dataset_id: int = Query(..., ge=1),
    risk_level: str = Query("High"),
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    db: Session = Depends(get_db),
):
    if risk_level not in ["High", "Medium", "Low"]:
        raise HTTPException(
            status_code=400,
            detail="risk_level must be High, Medium, or Low",
        )

    query = (
        db.query(Customer, Prediction)
        .join(Prediction, Prediction.customer_id == Customer.id)
        .filter(
            Customer.dataset_id == dataset_id,
            Prediction.risk_level == risk_level,
        )
        .order_by(desc(Prediction.churn_probability))
    )

    total = query.count()

    records = (
        query.offset((page - 1) * page_size)
        .limit(page_size)
        .all()
    )

    recommendations = []

    for customer, prediction in records:
        suggestion = generate_recommendation(customer, prediction)

        recommendations.append({
            "customer_id": customer.id,
            "external_id": customer.external_id,
            "tenure_months": customer.tenure_months,
            "monthly_charges": customer.monthly_charges,
            "contract_type": customer.contract_type,
            "payment_method": customer.payment_method,
            "churn_probability": round(
                prediction.churn_probability, 2
            ),
            "risk_level": prediction.risk_level,
            "prediction_id": prediction.id,
            "action_type": suggestion["action_type"],
            "recommendation": suggestion["recommendation"],
        })

    return {
        "dataset_id": dataset_id,
        "risk_level": risk_level,
        "total": total,
        "page": page,
        "page_size": page_size,
        "recommendations": recommendations,
        "status": "success",
    }


# --------------------------------------------------
# CREATE RETENTION ACTION
# --------------------------------------------------

@router.post("/actions", status_code=201)
def create_retention_action(
    payload: RetentionActionCreate,
    db: Session = Depends(get_db),
):
    customer = (
        db.query(Customer)
        .filter(Customer.id == payload.customer_id)
        .first()
    )

    if not customer:
        raise HTTPException(
            status_code=404,
            detail="Customer not found",
        )

    if payload.prediction_id is not None:
        prediction = (
            db.query(Prediction)
            .filter(
                Prediction.id == payload.prediction_id,
                Prediction.customer_id == payload.customer_id,
            )
            .first()
        )

        if not prediction:
            raise HTTPException(
                status_code=404,
                detail="Prediction not found for this customer",
            )

    action = RetentionAction(
        customer_id=payload.customer_id,
        prediction_id=payload.prediction_id,
        action_type=payload.action_type,
        recommendation=payload.recommendation,
        estimated_cost=payload.estimated_cost,
        status="proposed",
    )

    db.add(action)
    db.commit()
    db.refresh(action)

    return {
        "id": action.id,
        "customer_id": action.customer_id,
        "prediction_id": action.prediction_id,
        "action_type": action.action_type,
        "recommendation": action.recommendation,
        "status": action.status,
        "estimated_cost": action.estimated_cost,
        "created_at": action.created_at,
        "message": "Retention action created successfully",
    }


# --------------------------------------------------
# GET SAVED RETENTION ACTIONS
# --------------------------------------------------

@router.get("/actions")
def get_retention_actions(
    dataset_id: int = Query(..., ge=1),
    status: str | None = Query(default=None),
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    db: Session = Depends(get_db),
):
    query = (
        db.query(RetentionAction, Customer)
        .join(Customer, RetentionAction.customer_id == Customer.id)
        .filter(Customer.dataset_id == dataset_id)
    )

    if status:
        query = query.filter(RetentionAction.status == status)

    total = query.count()

    records = (
        query.order_by(desc(RetentionAction.created_at))
        .offset((page - 1) * page_size)
        .limit(page_size)
        .all()
    )

    actions = []

    for action, customer in records:
        actions.append({
            "id": action.id,
            "customer_id": customer.id,
            "external_id": customer.external_id,
            "prediction_id": action.prediction_id,
            "action_type": action.action_type,
            "recommendation": action.recommendation,
            "status": action.status,
            "estimated_cost": action.estimated_cost,
            "created_at": action.created_at,
        })

    return {
        "dataset_id": dataset_id,
        "total": total,
        "page": page,
        "page_size": page_size,
        "actions": actions,
        "status": "success",
    }


# --------------------------------------------------
# UPDATE RETENTION ACTION STATUS
# --------------------------------------------------

@router.patch("/actions/{action_id}/status")
def update_retention_action_status(
    action_id: int,
    payload: RetentionStatusUpdate,
    db: Session = Depends(get_db),
):
    allowed_statuses = [
        "proposed",
        "accepted",
        "in_progress",
        "completed",
        "rejected",
    ]

    if payload.status not in allowed_statuses:
        raise HTTPException(
            status_code=400,
            detail=f"Status must be one of: {', '.join(allowed_statuses)}",
        )

    action = (
        db.query(RetentionAction)
        .filter(RetentionAction.id == action_id)
        .first()
    )

    if not action:
        raise HTTPException(
            status_code=404,
            detail="Retention action not found",
        )

    action.status = payload.status

    db.commit()
    db.refresh(action)

    return {
        "id": action.id,
        "status": action.status,
        "message": "Retention action status updated successfully",
    }


# --------------------------------------------------
# REVENUE AT RISK ANALYSIS
# --------------------------------------------------

@router.get("/revenue-analysis")
def get_revenue_analysis(
    dataset_id: int = Query(..., ge=1),
    db: Session = Depends(get_db),
):
    # Select the latest prediction ID for each customer.
    # This prevents customers from being counted multiple times
    # if predictions are generated again in the future.

    latest_predictions = (
        db.query(
            Prediction.customer_id.label("customer_id"),
            func.max(Prediction.id).label("latest_prediction_id"),
        )
        .group_by(Prediction.customer_id)
        .subquery()
    )

    risk_rows = (
        db.query(
            Prediction.risk_level,
            func.count(Customer.id).label("customer_count"),
            func.sum(Customer.monthly_charges).label("monthly_revenue"),
        )
        .join(
            latest_predictions,
            Prediction.id == latest_predictions.c.latest_prediction_id,
        )
        .join(
            Customer,
            Customer.id == Prediction.customer_id,
        )
        .filter(Customer.dataset_id == dataset_id)
        .group_by(Prediction.risk_level)
        .all()
    )

    risk_analysis = {
        "High": {
            "customer_count": 0,
            "monthly_revenue": 0.0,
        },
        "Medium": {
            "customer_count": 0,
            "monthly_revenue": 0.0,
        },
        "Low": {
            "customer_count": 0,
            "monthly_revenue": 0.0,
        },
    }

    for risk, count, revenue in risk_rows:
        if risk in risk_analysis:
            risk_analysis[risk] = {
                "customer_count": int(count or 0),
                "monthly_revenue": round(float(revenue or 0), 2),
            }

    total_customers = sum(
        item["customer_count"]
        for item in risk_analysis.values()
    )

    total_monthly_revenue = sum(
        item["monthly_revenue"]
        for item in risk_analysis.values()
    )

    high_risk_revenue = risk_analysis["High"]["monthly_revenue"]

    return {
        "dataset_id": dataset_id,
        "total_customers": total_customers,
        "total_monthly_revenue": round(total_monthly_revenue, 2),
        "monthly_revenue_at_risk": high_risk_revenue,
        "risk_analysis": risk_analysis,
        "currency": "USD",
        "status": "success",
    }
