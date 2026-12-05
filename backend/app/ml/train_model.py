
from pathlib import Path
from datetime import datetime, timezone
import json

import joblib
import pandas as pd

from sklearn.compose import ColumnTransformer
from sklearn.impute import SimpleImputer
from sklearn.preprocessing import OneHotEncoder, StandardScaler
from sklearn.pipeline import Pipeline
from sklearn.model_selection import train_test_split
from sklearn.linear_model import LogisticRegression
from sklearn.ensemble import RandomForestClassifier
from sklearn.metrics import (
    accuracy_score,
    precision_score,
    recall_score,
    f1_score,
    roc_auc_score,
    confusion_matrix,
    classification_report,
)


# --------------------------------------------------
# 1. PROJECT PATHS
# --------------------------------------------------

PROJECT_ROOT = Path(__file__).resolve().parents[3]

DATASET_PATH = (
    PROJECT_ROOT
    / "data"
    / "raw"
    / "c9542e948537485ca92a30408abcd5a6_WA_Fn-UseC_-Telco-Customer-Churn.csv"
)

ARTIFACT_DIR = PROJECT_ROOT / "backend" / "artifacts"
MODEL_PATH = ARTIFACT_DIR / "churn_model.joblib"
METRICS_PATH = ARTIFACT_DIR / "training_metrics.json"

ARTIFACT_DIR.mkdir(parents=True, exist_ok=True)


# --------------------------------------------------
# 2. FEATURE CONFIGURATION
# --------------------------------------------------

NUMERIC_FEATURES = [
    "tenure",
    "MonthlyCharges",
    "TotalCharges",
]

CATEGORICAL_FEATURES = [
    "Contract",
    "InternetService",
    "PaymentMethod",
]

FEATURE_COLUMNS = NUMERIC_FEATURES + CATEGORICAL_FEATURES

TARGET_COLUMN = "Churn"


# --------------------------------------------------
# 3. LOAD AND PREPARE DATA
# --------------------------------------------------

def load_dataset():

    if not DATASET_PATH.exists():
        raise FileNotFoundError(
            f"Dataset not found: {DATASET_PATH}"
        )

    df = pd.read_csv(DATASET_PATH)

    required_columns = FEATURE_COLUMNS + [TARGET_COLUMN]

    missing_columns = [
        col for col in required_columns
        if col not in df.columns
    ]

    if missing_columns:
        raise ValueError(
            f"Missing required columns: {missing_columns}"
        )

    df = df[required_columns].copy()

    # Convert numerical columns safely.
    for column in NUMERIC_FEATURES:
        df[column] = pd.to_numeric(
            df[column],
            errors="coerce"
        )

    # Clean categorical columns.
    for column in CATEGORICAL_FEATURES:
        df[column] = (
            df[column]
            .astype("string")
            .str.strip()
            .replace("", pd.NA)
        )

    # Convert target labels into binary values.
    df[TARGET_COLUMN] = (
        df[TARGET_COLUMN]
        .astype(str)
        .str.strip()
        .str.lower()
        .map({"no": 0, "yes": 1})
    )

    # Remove rows without a valid target.
    df = df.dropna(subset=[TARGET_COLUMN])

    X = df[FEATURE_COLUMNS]
    y = df[TARGET_COLUMN].astype(int)

    print("\nDATASET INFORMATION")
    print("-------------------")
    print("Total records:", len(df))
    print("Features:", FEATURE_COLUMNS)
    print("Retained customers:", int((y == 0).sum()))
    print("Churned customers:", int((y == 1).sum()))

    return X, y


# --------------------------------------------------
# 4. BUILD PREPROCESSING PIPELINE
# --------------------------------------------------

def create_preprocessor():

    numeric_pipeline = Pipeline(
        steps=[
            ("imputer", SimpleImputer(strategy="median")),
            ("scaler", StandardScaler()),
        ]
    )

    categorical_pipeline = Pipeline(
        steps=[
            ("imputer", SimpleImputer(strategy="most_frequent")),
            (
                "encoder",
                OneHotEncoder(handle_unknown="ignore"),
            ),
        ]
    )

    preprocessor = ColumnTransformer(
        transformers=[
            ("numeric", numeric_pipeline, NUMERIC_FEATURES),
            (
                "categorical",
                categorical_pipeline,
                CATEGORICAL_FEATURES,
            ),
        ]
    )

    return preprocessor


# --------------------------------------------------
# 5. DEFINE MODELS
# --------------------------------------------------

def create_models():

    return {
        "Logistic Regression": LogisticRegression(
            max_iter=2000,
            class_weight="balanced",
            random_state=42,
        ),

        "Random Forest": RandomForestClassifier(
            n_estimators=400,
            min_samples_leaf=3,
            class_weight="balanced_subsample",
            random_state=42,
            n_jobs=-1,
        ),
    }


# --------------------------------------------------
# 6. EVALUATE MODEL
# --------------------------------------------------

def evaluate_model(model, X_test, y_test):

    predictions = model.predict(X_test)

    probabilities = model.predict_proba(X_test)[:, 1]

    metrics = {
        "accuracy": round(
            accuracy_score(y_test, predictions), 4
        ),
        "precision": round(
            precision_score(
                y_test, predictions, zero_division=0
            ), 4
        ),
        "recall": round(
            recall_score(
                y_test, predictions, zero_division=0
            ), 4
        ),
        "f1_score": round(
            f1_score(
                y_test, predictions, zero_division=0
            ), 4
        ),
        "roc_auc": round(
            roc_auc_score(y_test, probabilities), 4
        ),
        "confusion_matrix": confusion_matrix(
            y_test, predictions
        ).tolist(),
    }

    return metrics


# --------------------------------------------------
# 7. TRAIN AND COMPARE MODELS
# --------------------------------------------------

def train():

    X, y = load_dataset()

    X_train, X_test, y_train, y_test = train_test_split(
        X,
        y,
        test_size=0.20,
        random_state=42,
        stratify=y,
    )

    print("\nTRAINING INFORMATION")
    print("--------------------")
    print("Training records:", len(X_train))
    print("Testing records:", len(X_test))

    models = create_models()

    results = {}
    trained_models = {}

    for model_name, classifier in models.items():

        print(f"\nTraining {model_name}...")

        pipeline = Pipeline(
            steps=[
                ("preprocessor", create_preprocessor()),
                ("classifier", classifier),
            ]
        )

        pipeline.fit(X_train, y_train)

        metrics = evaluate_model(
            pipeline,
            X_test,
            y_test,
        )

        results[model_name] = metrics
        trained_models[model_name] = pipeline

        print(f"\n{model_name} RESULTS")
        print("--------------------")

        for metric_name, value in metrics.items():
            print(f"{metric_name}: {value}")

    # Select the model with the highest test ROC-AUC.
    best_model_name = max(
        results,
        key=lambda name: results[name]["roc_auc"],
    )

    best_model = trained_models[best_model_name]

    print("\nBEST MODEL")
    print("----------")
    print(best_model_name)

    print("\nCLASSIFICATION REPORT")
    print("---------------------")

    final_predictions = best_model.predict(X_test)

    print(
        classification_report(
            y_test,
            final_predictions,
            target_names=["Retained", "Churned"],
            zero_division=0,
        )
    )

    # Save the selected model and its metadata.
    model_bundle = {
        "model": best_model,
        "model_name": best_model_name,
        "feature_columns": FEATURE_COLUMNS,
        "numeric_features": NUMERIC_FEATURES,
        "categorical_features": CATEGORICAL_FEATURES,
        "threshold": 0.50,
        "trained_at": datetime.now(
            timezone.utc
        ).isoformat(),
        "training_records": len(X_train),
        "testing_records": len(X_test),
        "metrics": results[best_model_name],
    }

    joblib.dump(model_bundle, MODEL_PATH)

    metrics_output = {
        "dataset": DATASET_PATH.name,
        "total_records": len(X),
        "training_records": len(X_train),
        "testing_records": len(X_test),
        "selected_model": best_model_name,
        "model_comparison": results,
        "selected_model_metrics": results[best_model_name],
        "trained_at": model_bundle["trained_at"],
    }

    with open(METRICS_PATH, "w") as file:
        json.dump(metrics_output, file, indent=4)

    print("\nSAVED FILES")
    print("-----------")
    print("Model:", MODEL_PATH)
    print("Metrics:", METRICS_PATH)

    print("\nTRAINING COMPLETED SUCCESSFULLY!")


if __name__ == "__main__":
    train()
