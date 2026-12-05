
from pathlib import Path

import joblib
import numpy as np
import pandas as pd
import shap

from sqlalchemy.orm import Session

from backend.app.models.customer import Customer


PROJECT_ROOT = Path(__file__).resolve().parents[3]
MODEL_PATH = PROJECT_ROOT / "backend" / "artifacts" / "churn_model.joblib"


def get_global_explanations(
    dataset_id: int,
    db: Session,
    sample_size: int = 300,
):
    # 1. Load the already-trained model bundle.
    if not MODEL_PATH.exists():
        raise FileNotFoundError("Trained churn model was not found.")

    model_bundle = joblib.load(MODEL_PATH)

    pipeline = model_bundle["model"]
    preprocessor = pipeline.named_steps["preprocessor"]
    classifier = pipeline.named_steps["classifier"]

    # 2. Retrieve customers belonging to this dataset.
    customers = (
        db.query(Customer)
        .filter(Customer.dataset_id == dataset_id)
        .order_by(Customer.id.asc())
        .all()
    )

    if not customers:
        raise ValueError("No customers found for this dataset.")

    # 3. Convert database records into the model's expected inputs.
    records = []

    for customer in customers:
        records.append({
            "tenure": customer.tenure_months,
            "MonthlyCharges": customer.monthly_charges,
            "TotalCharges": customer.total_charges,
            "Contract": customer.contract_type,
            "InternetService": customer.internet_service,
            "PaymentMethod": customer.payment_method,
        })

    customer_data = pd.DataFrame(
        records,
        columns=model_bundle["feature_columns"],
    )

    # 4. Use a reproducible sample to keep SHAP computation efficient.
    if len(customer_data) > sample_size:
        customer_data = customer_data.sample(
            n=sample_size,
            random_state=42,
        )

    # 5. Apply the exact preprocessing used during model training.
    transformed_data = preprocessor.transform(customer_data)

    if hasattr(transformed_data, "toarray"):
        transformed_data = transformed_data.toarray()

    transformed_data = np.asarray(
        transformed_data,
        dtype=float,
    )

    feature_names = preprocessor.get_feature_names_out()

    # 6. Build a SHAP explainer for the trained classifier.
    background = transformed_data[
        :min(100, len(transformed_data))
    ]

    explainer = shap.Explainer(
        classifier,
        background,
        feature_names=feature_names,
    )

    shap_explanation = explainer(transformed_data)

    shap_values = shap_explanation.values

    # 7. Extract the positive class (customer churn).
    if isinstance(shap_values, list):
        shap_values = shap_values[1]

    elif shap_values.ndim == 3:
        shap_values = shap_values[:, :, 1]

    # 8. Calculate mean absolute SHAP importance.
    importance = np.mean(
        np.abs(shap_values),
        axis=0,
    )

    feature_results = []

    for name, score in zip(feature_names, importance):
        readable_name = str(name)

        if readable_name.startswith("numeric__"):
            readable_name = readable_name.replace(
                "numeric__", ""
            )

        elif readable_name.startswith("categorical__"):
            readable_name = readable_name.replace(
                "categorical__", ""
            )

        feature_results.append({
            "feature": readable_name,
            "importance": round(float(score), 5),
        })

    # 9. Sort features from most influential to least influential.
    feature_results.sort(
        key=lambda item: item["importance"],
        reverse=True,
    )

    return {
        "dataset_id": dataset_id,
        "model_name": model_bundle["model_name"],
        "customers_analyzed": len(customer_data),
        "total_customers": len(customers),
        "explanation_method": "SHAP",
        "importance_metric": "Mean absolute SHAP value",
        "features": feature_results,
        "status": "success",
    }

def get_customer_explanation(
    customer_id: int,
    db: Session,
):
    # 1. Retrieve the customer.
    customer = (
        db.query(Customer)
        .filter(Customer.id == customer_id)
        .first()
    )

    if not customer:
        raise ValueError("Customer not found.")

    # 2. Load the trained model.
    if not MODEL_PATH.exists():
        raise FileNotFoundError("Trained churn model was not found.")

    model_bundle = joblib.load(MODEL_PATH)

    pipeline = model_bundle["model"]
    preprocessor = pipeline.named_steps["preprocessor"]
    classifier = pipeline.named_steps["classifier"]

    feature_columns = model_bundle["feature_columns"]

    # 3. Prepare this customer's original feature values.
    customer_record = {
        "tenure": customer.tenure_months,
        "MonthlyCharges": customer.monthly_charges,
        "TotalCharges": customer.total_charges,
        "Contract": customer.contract_type,
        "InternetService": customer.internet_service,
        "PaymentMethod": customer.payment_method,
    }

    customer_data = pd.DataFrame(
        [customer_record],
        columns=feature_columns,
    )

    # 4. Retrieve a representative background sample.
    background_customers = (
        db.query(Customer)
        .filter(
            Customer.dataset_id == customer.dataset_id
        )
        .order_by(Customer.id.asc())
        .all()
    )

    background_records = [
        {
            "tenure": item.tenure_months,
            "MonthlyCharges": item.monthly_charges,
            "TotalCharges": item.total_charges,
            "Contract": item.contract_type,
            "InternetService": item.internet_service,
            "PaymentMethod": item.payment_method,
        }
        for item in background_customers
    ]

    background_data = pd.DataFrame(
        background_records,
        columns=feature_columns,
    )

    if len(background_data) > 100:
        background_data = background_data.sample(
            n=100,
            random_state=42,
        )

    # 5. Apply the trained preprocessing pipeline.
    transformed_background = preprocessor.transform(
        background_data
    )

    transformed_customer = preprocessor.transform(
        customer_data
    )

    if hasattr(transformed_background, "toarray"):
        transformed_background = transformed_background.toarray()

    if hasattr(transformed_customer, "toarray"):
        transformed_customer = transformed_customer.toarray()

    transformed_background = np.asarray(
        transformed_background,
        dtype=float,
    )

    transformed_customer = np.asarray(
        transformed_customer,
        dtype=float,
    )

    feature_names = preprocessor.get_feature_names_out()

    # 6. Calculate SHAP values for this customer.
    explainer = shap.Explainer(
        classifier,
        transformed_background,
        feature_names=feature_names,
    )

    explanation = explainer(transformed_customer)

    shap_values = explanation.values

    if isinstance(shap_values, list):
        shap_values = shap_values[1][0]

    elif shap_values.ndim == 3:
        shap_values = shap_values[0, :, 1]

    else:
        shap_values = shap_values[0]

    # 7. Group encoded features into original customer attributes.
    grouped_contributions = {}

    for name, contribution in zip(
        feature_names,
        shap_values,
    ):
        name = str(name)
        original_feature = name

        if name.startswith("numeric__"):
            original_feature = name.replace(
                "numeric__", ""
            )

        elif name.startswith("categorical__"):
            encoded_name = name.replace(
                "categorical__", ""
            )

            for column in feature_columns:
                if encoded_name.startswith(column + "_"):
                    original_feature = column
                    break

        grouped_contributions[original_feature] = (
            grouped_contributions.get(original_feature, 0.0)
            + float(contribution)
        )

    # 8. Convert contributions into readable explanations.
    feature_explanations = []

    for feature, contribution in grouped_contributions.items():
        feature_explanations.append({
            "feature": feature,
            "value": customer_record.get(feature),
            "shap_value": round(contribution, 6),
            "direction": (
                "increases_churn"
                if contribution > 0
                else "decreases_churn"
            ),
        })

    feature_explanations.sort(
        key=lambda item: abs(item["shap_value"]),
        reverse=True,
    )

    # 9. Calculate the current model probability.
    probability = float(
        pipeline.predict_proba(customer_data)[0][1]
    ) * 100

    if probability < 30:
        risk_level = "Low"
    elif probability < 60:
        risk_level = "Medium"
    else:
        risk_level = "High"

    # 10. Return the individual explanation.
    return {
        "customer_id": customer.id,
        "external_id": customer.external_id,
        "dataset_id": customer.dataset_id,
        "model_name": model_bundle["model_name"],
        "churn_probability": round(probability, 2),
        "risk_level": risk_level,
        "customer_features": customer_record,
        "explanation_method": "SHAP",
        "contributions": feature_explanations,
        "status": "success",
    }
