
from typing import Any

import numpy as np
import pandas as pd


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

FEATURES = NUMERIC_FEATURES + CATEGORICAL_FEATURES

# PSI interpretation thresholds.
LOW_DRIFT_THRESHOLD = 0.10
HIGH_DRIFT_THRESHOLD = 0.20


def prepare_incoming_data(df: pd.DataFrame) -> pd.DataFrame:
    """
    Standardize incoming telecom CSV column names.
    Supports the IBM Telco Customer Churn dataset format.
    """

    df = df.copy()

    column_mapping = {
        "tenure": "tenure",
        "monthlycharges": "MonthlyCharges",
        "totalcharges": "TotalCharges",
        "contract": "Contract",
        "internetservice": "InternetService",
        "paymentmethod": "PaymentMethod",
    }

    normalized_columns = {
        str(column).strip().lower().replace(" ", ""): column
        for column in df.columns
    }

    renamed_columns = {}

    for normalized_name, original_name in normalized_columns.items():
        if normalized_name in column_mapping:
            renamed_columns[original_name] = column_mapping[normalized_name]

    df = df.rename(columns=renamed_columns)

    missing_features = [
        feature for feature in FEATURES
        if feature not in df.columns
    ]

    if missing_features:
        raise ValueError(
            "Incoming CSV is missing required columns: "
            + ", ".join(missing_features)
        )

    return df[FEATURES].copy()


def calculate_numeric_psi(
    reference: pd.Series,
    incoming: pd.Series,
) -> float:
    """
    Calculate PSI using reference-data quantile bins.
    """

    reference = pd.to_numeric(reference, errors="coerce")
    incoming = pd.to_numeric(incoming, errors="coerce")

    reference = reference.replace([np.inf, -np.inf], np.nan)
    incoming = incoming.replace([np.inf, -np.inf], np.nan)

    reference = reference.dropna()
    incoming = incoming.dropna()

    if reference.empty or incoming.empty:
        raise ValueError(
            "Numeric feature has no valid values for comparison."
        )

    quantiles = np.linspace(0, 1, 11)

    inner_edges = np.unique(
        reference.quantile(quantiles).to_numpy()
    )

    if len(inner_edges) < 2:
        value = float(reference.iloc[0])
        bin_edges = [-np.inf, value, np.inf]
    else:
        bin_edges = [
            -np.inf,
            *inner_edges[1:-1].tolist(),
            np.inf,
        ]

    reference_bins = pd.cut(
        reference,
        bins=bin_edges,
        include_lowest=True,
    )

    incoming_bins = pd.cut(
        incoming,
        bins=bin_edges,
        include_lowest=True,
    )

    reference_counts = reference_bins.value_counts(
        sort=False
    ).to_numpy(dtype=float)

    incoming_counts = incoming_bins.value_counts(
        sort=False
    ).to_numpy(dtype=float)

    return _calculate_psi_from_counts(
        reference_counts,
        incoming_counts,
    )


def calculate_categorical_psi(
    reference: pd.Series,
    incoming: pd.Series,
) -> float:
    """
    Calculate PSI for categorical features.
    """

    reference = (
        reference.fillna("Missing")
        .astype(str)
        .str.strip()
        .replace("", "Missing")
    )

    incoming = (
        incoming.fillna("Missing")
        .astype(str)
        .str.strip()
        .replace("", "Missing")
    )

    categories = sorted(
        set(reference.unique()) | set(incoming.unique())
    )

    reference_counts = (
        reference.value_counts()
        .reindex(categories, fill_value=0)
        .to_numpy(dtype=float)
    )

    incoming_counts = (
        incoming.value_counts()
        .reindex(categories, fill_value=0)
        .to_numpy(dtype=float)
    )

    return _calculate_psi_from_counts(
        reference_counts,
        incoming_counts,
    )


def _calculate_psi_from_counts(
    reference_counts: np.ndarray,
    incoming_counts: np.ndarray,
) -> float:
    """
    Calculate PSI from two frequency distributions.
    """

    epsilon = 1e-6

    reference_percentages = (
        reference_counts / reference_counts.sum()
    )

    incoming_percentages = (
        incoming_counts / incoming_counts.sum()
    )

    reference_percentages = np.clip(
        reference_percentages,
        epsilon,
        None,
    )

    incoming_percentages = np.clip(
        incoming_percentages,
        epsilon,
        None,
    )

    psi = np.sum(
        (incoming_percentages - reference_percentages)
        * np.log(
            incoming_percentages / reference_percentages
        )
    )

    return float(psi)


def classify_drift(psi: float) -> str:
    if psi < LOW_DRIFT_THRESHOLD:
        return "Low"

    if psi < HIGH_DRIFT_THRESHOLD:
        return "Moderate"

    return "High"


def analyze_drift(
    reference_df: pd.DataFrame,
    incoming_df: pd.DataFrame,
) -> dict[str, Any]:
    """
    Compare an incoming telecom customer batch against
    the reference customer dataset.
    """

    incoming_df = prepare_incoming_data(incoming_df)

    missing_reference_features = [
        feature for feature in FEATURES
        if feature not in reference_df.columns
    ]

    if missing_reference_features:
        raise ValueError(
            "Reference data is missing required features: "
            + ", ".join(missing_reference_features)
        )

    reference_df = reference_df[FEATURES].copy()

    if reference_df.empty:
        raise ValueError("Reference dataset is empty.")

    if incoming_df.empty:
        raise ValueError("Incoming dataset is empty.")

    feature_results = []

    for feature in FEATURES:

        if feature in NUMERIC_FEATURES:

            reference_values = pd.to_numeric(
                reference_df[feature],
                errors="coerce",
            )

            incoming_values = pd.to_numeric(
                incoming_df[feature],
                errors="coerce",
            )

            valid_reference = reference_values.dropna()

            if valid_reference.empty:
                raise ValueError(
                    f"Reference feature '{feature}' has no valid numeric values."
                )

            median_value = float(valid_reference.median())

            reference_values = reference_values.fillna(median_value)
            incoming_values = incoming_values.fillna(median_value)

            psi = calculate_numeric_psi(
                reference_values,
                incoming_values,
            )

            feature_type = "numerical"

        else:

            reference_values = (
                reference_df[feature]
                .fillna("Missing")
                .astype(str)
                .str.strip()
                .replace("", "Missing")
            )

            incoming_values = (
                incoming_df[feature]
                .fillna("Missing")
                .astype(str)
                .str.strip()
                .replace("", "Missing")
            )

            psi = calculate_categorical_psi(
                reference_values,
                incoming_values,
            )

            feature_type = "categorical"

        drift_level = classify_drift(psi)

        feature_results.append({
            "feature": feature,
            "feature_type": feature_type,
            "psi": round(psi, 6),
            "drift_level": drift_level,
            "reference_records": len(reference_df),
            "incoming_records": len(incoming_df),
        })

    high_drift_count = sum(
        item["drift_level"] == "High"
        for item in feature_results
    )

    moderate_drift_count = sum(
        item["drift_level"] == "Moderate"
        for item in feature_results
    )

    low_drift_count = sum(
        item["drift_level"] == "Low"
        for item in feature_results
    )

    if high_drift_count > 0:
        overall_status = "High"
    elif moderate_drift_count > 0:
        overall_status = "Moderate"
    else:
        overall_status = "Low"

    return {
        "status": "success",
        "overall_drift_level": overall_status,
        "reference_records": len(reference_df),
        "incoming_records": len(incoming_df),
        "features_analyzed": len(feature_results),
        "drift_summary": {
            "low": low_drift_count,
            "moderate": moderate_drift_count,
            "high": high_drift_count,
        },
        "thresholds": {
            "low": LOW_DRIFT_THRESHOLD,
            "high": HIGH_DRIFT_THRESHOLD,
        },
        "features": feature_results,
        "method": "Population Stability Index (PSI)",
    }
