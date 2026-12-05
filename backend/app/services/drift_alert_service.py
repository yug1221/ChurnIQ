
from sqlalchemy.orm import Session

from backend.app.models.drift_analysis import DriftAnalysis
from backend.app.models.drift_alert import DriftAlert


def generate_drift_alerts(
    db: Session,
    analysis: DriftAnalysis,
) -> list[DriftAlert]:
    """
    Generate and persist alerts from a saved drift analysis.

    Creates:
    - One overall alert for Moderate or High drift.
    - One alert for each Moderate or High feature.
    """

    alerts = []

    overall_level = analysis.overall_drift_level

    # Overall drift alert.
    if overall_level in ("Moderate", "High"):

        overall_message = (
            f"Overall data drift is {overall_level}. "
            f"{analysis.features_analyzed} features were analyzed."
        )

        alerts.append(
            DriftAlert(
                analysis_id=analysis.id,
                dataset_id=analysis.dataset_id,
                feature_name="Overall Dataset",
                psi_score=0.0,
                severity=overall_level,
                message=overall_message,
                status="Active",
            )
        )

    # Feature-level alerts.
    for feature in analysis.feature_results:

        severity = feature.get("drift_level", "Low")

        if severity not in ("Moderate", "High"):
            continue

        feature_name = feature.get("feature", "Unknown feature")
        psi_score = float(feature.get("psi", 0.0))

        message = (
            f"{feature_name} shows {severity.lower()} data drift. "
            f"PSI score: {psi_score:.4f}."
        )

        alerts.append(
            DriftAlert(
                analysis_id=analysis.id,
                dataset_id=analysis.dataset_id,
                feature_name=feature_name,
                psi_score=psi_score,
                severity=severity,
                message=message,
                status="Active",
            )
        )

    # Save all alerts together.
    if alerts:
        db.add_all(alerts)
        db.flush()

    return alerts
