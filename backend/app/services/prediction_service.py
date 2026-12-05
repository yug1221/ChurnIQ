
from pathlib import Path

import joblib
import pandas as pd

from sqlalchemy.orm import Session

from backend.app.models.customer import Customer
from backend.app.models.prediction import Prediction
from backend.app.models.model_version import ModelVersion


# --------------------------------------------------
# PATHS AND CONFIGURATION
# --------------------------------------------------

PROJECT_ROOT = Path(__file__).resolve().parents[3]

MODEL_PATH = (
    PROJECT_ROOT
    / "backend"
    / "artifacts"
    / "churn_model.joblib"
)

BATCH_SIZE = 500

RISK_LOW_THRESHOLD = 0.30
RISK_HIGH_THRESHOLD = 0.60


# --------------------------------------------------
# LOAD TRAINED MODEL
# --------------------------------------------------

def load_model():

    if not MODEL_PATH.exists():
        raise FileNotFoundError(
            "Trained churn model not found. "
            "Train the model before generating predictions."
        )

    return joblib.load(MODEL_PATH)


# --------------------------------------------------
# DETERMINE CUSTOMER RISK
# --------------------------------------------------

def get_risk_level(probability: float) -> str:

    if probability < RISK_LOW_THRESHOLD:
        return "Low"

    if probability < RISK_HIGH_THRESHOLD:
        return "Medium"

    return "High"


# --------------------------------------------------
# REGISTER MODEL VERSION
# --------------------------------------------------

def register_model_version(
    model_bundle: dict,
    db: Session,
) -> ModelVersion:

    trained_at = model_bundle["trained_at"]

    model_name = model_bundle["model_name"]

    version_name = (
        f"{model_name.lower().replace(' ', '-')}-"
        f"{trained_at.replace(':', '').replace('-', '')}"
    )

    existing_version = (
        db.query(ModelVersion)
        .filter(ModelVersion.version_name == version_name)
        .first()
    )

    if existing_version:
        existing_version.is_active = True
        return existing_version

    # Only one model version is marked active.
    db.query(ModelVersion).update(
        {ModelVersion.is_active: False}
    )

    model_version = ModelVersion(
        version_name=version_name,
        algorithm=model_name,
        metrics=model_bundle["metrics"],
        is_active=True,
    )

    db.add(model_version)
    db.flush()

    return model_version


# --------------------------------------------------
# GENERATE CUSTOMER PREDICTIONS
# --------------------------------------------------

def generate_predictions(
    dataset_id: int,
    db: Session,
) -> dict:

    # Load the saved model bundle.
    model_bundle = load_model()

    model = model_bundle["model"]

    feature_columns = model_bundle["feature_columns"]

    threshold = model_bundle.get("threshold", 0.50)

    # Fetch customers belonging to the requested dataset.
    customers = (
        db.query(Customer)
        .filter(Customer.dataset_id == dataset_id)
        .order_by(Customer.id)
        .all()
    )

    if not customers:
        raise ValueError(
            f"No customers found for dataset {dataset_id}."
        )

    # Convert database records into model input.
    customer_features = pd.DataFrame(
        [
            {
                "tenure": customer.tenure_months,
                "MonthlyCharges": customer.monthly_charges,
                "TotalCharges": customer.total_charges,
                "Contract": customer.contract_type,
                "InternetService": customer.internet_service,
                "PaymentMethod": customer.payment_method,
            }
            for customer in customers
        ],
        columns=feature_columns,
    )

    # Generate probability of churn.
    probabilities = model.predict_proba(
        customer_features
    )[:, 1]

    # Register the model version.
    model_version = register_model_version(
        model_bundle,
        db,
    )

    prediction_records = []

    risk_counts = {
        "Low": 0,
        "Medium": 0,
        "High": 0,
    }

    churn_flags = 0

    for customer, probability in zip(
        customers,
        probabilities,
    ):

        probability = float(probability)

        risk_level = get_risk_level(probability)

        risk_counts[risk_level] += 1

        predicted_churn = probability >= threshold

        if predicted_churn:
            churn_flags += 1

        prediction_records.append(
            Prediction(
                customer_id=customer.id,
                model_version_id=model_version.id,
                churn_probability=round(
                    probability * 100,
                    2,
                ),
                risk_level=risk_level,
            )
        )

    try:

        # Preserve previous predictions as history.
        for start in range(
            0,
            len(prediction_records),
            BATCH_SIZE,
        ):

            db.add_all(
                prediction_records[
                    start:start + BATCH_SIZE
                ]
            )

            db.flush()

        db.commit()

    except Exception:

        db.rollback()
        raise

    return {
        "dataset_id": dataset_id,
        "model_version_id": model_version.id,
        "model_name": model_bundle["model_name"],
        "total_customers_scored": len(customers),
        "predicted_churn_customers": churn_flags,
        "risk_distribution": risk_counts,
        "predictions_created": len(prediction_records),
        "status": "completed",
    }
