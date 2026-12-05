
import pandas as pd

from sqlalchemy.orm import Session

from backend.app.models.customer import Customer
from backend.app.models.dataset import Dataset


def ingest_customers(dataset_id: int, db: Session) -> dict:
    """
    Import customer records from an uploaded telecom CSV
    into the customers table.
    """

    dataset = db.query(Dataset).filter(
        Dataset.id == dataset_id
    ).first()

    if not dataset:
        raise ValueError("Dataset not found.")

    if dataset.industry != "telecom":
        raise ValueError("Customer ingestion currently supports telecom only.")

    if not dataset.stored_filename:
        raise ValueError(
            "Stored filename is missing. The dataset file must be linked first."
        )

    from pathlib import Path

    project_root = Path(__file__).resolve().parents[3]
    file_path = project_root / "data" / "raw" / dataset.stored_filename

    if not file_path.exists():
        raise FileNotFoundError("Uploaded dataset file could not be found.")

    df = pd.read_csv(file_path)

    required_columns = [
        "customerID",
        "tenure",
        "MonthlyCharges",
        "TotalCharges",
        "Contract",
        "InternetService",
        "PaymentMethod",
        "Churn",
    ]

    missing_columns = [
        column for column in required_columns
        if column not in df.columns
    ]

    if missing_columns:
        raise ValueError(f"Missing columns: {missing_columns}")

    df = df.copy()

    df["TotalCharges"] = pd.to_numeric(
        df["TotalCharges"],
        errors="coerce"
    )

    df["tenure"] = pd.to_numeric(
        df["tenure"],
        errors="coerce"
    )

    df["MonthlyCharges"] = pd.to_numeric(
        df["MonthlyCharges"],
        errors="coerce"
    )

    df = df.drop_duplicates(subset=["customerID"])

    existing_ids = {
        row[0]
        for row in db.query(Customer.external_id)
        .filter(Customer.dataset_id == dataset_id)
        .all()
    }

    records = []

    for _, row in df.iterrows():
        external_id = str(row["customerID"]).strip()

        if not external_id or external_id in existing_ids:
            continue

        churn_value = str(row["Churn"]).strip().lower()

        if churn_value not in ["yes", "no"]:
            raise ValueError(
                f"Invalid churn value for customer {external_id}."
            )

        records.append(
            Customer(
                dataset_id=dataset_id,
                external_id=external_id,
                tenure_months=(
                    int(row["tenure"])
                    if pd.notna(row["tenure"]) else None
                ),
                monthly_charges=(
                    float(row["MonthlyCharges"])
                    if pd.notna(row["MonthlyCharges"]) else None
                ),
                total_charges=(
                    float(row["TotalCharges"])
                    if pd.notna(row["TotalCharges"]) else None
                ),
                contract_type=str(row["Contract"]),
                internet_service=str(row["InternetService"]),
                payment_method=str(row["PaymentMethod"]),
                churned=(churn_value == "yes"),
            )
        )

    try:
        batch_size = 500

        for start in range(0, len(records), batch_size):
            db.add_all(records[start:start + batch_size])
            db.flush()

        db.commit()

    except Exception:
        db.rollback()
        raise

    return {
        "dataset_id": dataset_id,
        "total_csv_rows": len(df),
        "new_customers_inserted": len(records),
        "existing_customers_skipped": len(existing_ids),
        "total_customers_in_dataset": (
            db.query(Customer)
            .filter(Customer.dataset_id == dataset_id)
            .count()
        ),
        "status": "completed",
    }
