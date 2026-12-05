
import pandas as pd
from pathlib import Path


REQUIRED_COLUMNS = [
    "customerID",
    "tenure",
    "MonthlyCharges",
    "TotalCharges",
    "Churn",
]


def profile_dataset(file_path: str) -> dict:
    """
    Read a CSV file, validate its structure,
    and return basic dataset statistics.
    """

    path = Path(file_path)

    if not path.exists():
        raise FileNotFoundError("Dataset file not found.")

    if path.suffix.lower() != ".csv":
        raise ValueError("Only CSV files are supported.")

    try:
        df = pd.read_csv(path)
    except Exception as exc:
        raise ValueError(f"Unable to read CSV file: {exc}") from exc

    if df.empty:
        raise ValueError("The uploaded CSV file is empty.")

    if df.columns.duplicated().any():
        raise ValueError("The CSV contains duplicate column names.")

    missing_columns = [
        column for column in REQUIRED_COLUMNS
        if column not in df.columns
    ]

    if missing_columns:
        raise ValueError(
            f"Missing required telecom columns: {missing_columns}"
        )

    missing_values = df.isnull().sum().to_dict()

    return {
        "total_rows": int(len(df)),
        "total_columns": int(len(df.columns)),
        "column_names": df.columns.tolist(),
        "missing_values": {
            column: int(count)
            for column, count in missing_values.items()
        },
        "duplicate_rows": int(df.duplicated().sum()),
        "churn_distribution": {
            str(key): int(value)
            for key, value in df["Churn"].value_counts(
                dropna=False
            ).items()
        },
    }
