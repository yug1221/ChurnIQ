
import shutil
from pathlib import Path
from uuid import uuid4

import pandas as pd
from fastapi import (
    APIRouter,
    Depends,
    File,
    Form,
    HTTPException,
    Query,
    UploadFile,
)
from sqlalchemy.orm import Session
from sqlalchemy.exc import SQLAlchemyError

from backend.app.core.database import get_db
from backend.app.models.dataset import Dataset
from backend.app.models.customer import Customer
from backend.app.services.dataset_service import profile_dataset


router = APIRouter(prefix="/api/datasets", tags=["Datasets"])

PROJECT_ROOT = Path(__file__).resolve().parents[3]
UPLOAD_DIR = PROJECT_ROOT / "data" / "raw"
UPLOAD_DIR.mkdir(parents=True, exist_ok=True)

MAX_FILE_SIZE = 20 * 1024 * 1024
PREVIEW_MAX_ROWS = 20
IMPORT_BATCH_SIZE = 500


# --------------------------------------------------
# HELPER: GET SAFE DATASET FILE PATH
# --------------------------------------------------

def get_dataset_file_path(dataset: Dataset) -> Path:
    """Resolve a stored CSV path safely inside the upload directory."""

    if not dataset.stored_filename:
        raise HTTPException(
            status_code=404,
            detail="The stored CSV file is not available for this dataset.",
        )

    upload_root = UPLOAD_DIR.resolve()
    file_path = (upload_root / dataset.stored_filename).resolve()

    if file_path.parent != upload_root:
        raise HTTPException(
            status_code=400,
            detail="Invalid dataset file path.",
        )

    if not file_path.is_file():
        raise HTTPException(
            status_code=404,
            detail="The stored CSV file could not be found.",
        )

    return file_path


# --------------------------------------------------
# 1. GET DATASET HISTORY
# --------------------------------------------------

@router.get("/")
def list_datasets(
    page: int = Query(1, ge=1),
    page_size: int = Query(10, ge=1, le=100),
    db: Session = Depends(get_db),
):
    """Return paginated dataset upload history, newest first."""

    total = db.query(Dataset).count()

    datasets = (
        db.query(Dataset)
        .order_by(Dataset.created_at.desc(), Dataset.id.desc())
        .offset((page - 1) * page_size)
        .limit(page_size)
        .all()
    )

    return {
        "total": total,
        "page": page,
        "page_size": page_size,
        "total_pages": (total + page_size - 1) // page_size,
        "datasets": [
            {
                "dataset_id": dataset.id,
                "filename": dataset.filename,
                "industry": dataset.industry,
                "total_rows": dataset.total_rows,
                "status": dataset.status,
                "created_at": (
                    dataset.created_at.isoformat()
                    if dataset.created_at
                    else None
                ),
            }
            for dataset in datasets
        ],
    }


# --------------------------------------------------
# 2. PREVIEW DATASET
# --------------------------------------------------

@router.get("/{dataset_id}/preview")
def preview_dataset(
    dataset_id: int,
    rows: int = Query(PREVIEW_MAX_ROWS, ge=1, le=PREVIEW_MAX_ROWS),
    db: Session = Depends(get_db),
):
    """Return a bounded preview of an uploaded CSV."""

    dataset = (
        db.query(Dataset)
        .filter(Dataset.id == dataset_id)
        .first()
    )

    if dataset is None:
        raise HTTPException(
            status_code=404,
            detail="Dataset not found.",
        )

    file_path = get_dataset_file_path(dataset)

    try:
        dataframe = pd.read_csv(file_path, nrows=rows)

    except Exception as exc:
        raise HTTPException(
            status_code=500,
            detail="Unable to read the stored dataset preview.",
        ) from exc

    preview_records = (
        dataframe.astype(object)
        .where(pd.notna(dataframe), None)
        .to_dict(orient="records")
    )

    return {
        "dataset_id": dataset.id,
        "filename": dataset.filename,
        "total_rows": dataset.total_rows,
        "preview_rows": len(preview_records),
        "columns": dataframe.columns.tolist(),
        "records": preview_records,
    }


# --------------------------------------------------
# 3. IMPORT DATASET INTO CUSTOMERS TABLE
# --------------------------------------------------

@router.post("/{dataset_id}/import")
def import_dataset(
    dataset_id: int,
    db: Session = Depends(get_db),
):
    """
    Validate a telecom CSV and import its records
    into the customers table.
    """

    dataset = (
        db.query(Dataset)
        .filter(Dataset.id == dataset_id)
        .first()
    )

    if dataset is None:
        raise HTTPException(
            status_code=404,
            detail="Dataset not found.",
        )

    if dataset.industry.lower() != "telecom":
        raise HTTPException(
            status_code=400,
            detail="Customer import currently supports telecom datasets only.",
        )

    # Prevent duplicate imports.
    existing_count = (
        db.query(Customer)
        .filter(Customer.dataset_id == dataset_id)
        .count()
    )

    if existing_count > 0 or dataset.status == "imported":
        raise HTTPException(
            status_code=409,
            detail=(
                f"This dataset already has {existing_count} imported "
                "customer records or has already been imported."
            ),
        )

    file_path = get_dataset_file_path(dataset)

    try:
        dataframe = pd.read_csv(file_path)

        # Required columns.
        required_columns = [
            "customerID",
            "tenure",
            "MonthlyCharges",
            "TotalCharges",
            "Churn",
        ]

        missing_columns = [
            column
            for column in required_columns
            if column not in dataframe.columns
        ]

        if missing_columns:
            raise HTTPException(
                status_code=400,
                detail=f"Missing required columns: {missing_columns}",
            )

        if dataframe.empty:
            raise HTTPException(
                status_code=400,
                detail="The uploaded dataset contains no records.",
            )

        # --------------------------------------------------
        # VALIDATE CUSTOMER IDs
        # --------------------------------------------------

        customer_ids = (
            dataframe["customerID"]
            .astype("string")
            .str.strip()
        )

        if customer_ids.isna().any() or customer_ids.eq("").any():
            raise HTTPException(
                status_code=400,
                detail="Customer IDs cannot be empty.",
            )

        if customer_ids.duplicated().any():
            raise HTTPException(
                status_code=400,
                detail="Duplicate customer IDs were found in the CSV.",
            )

        # --------------------------------------------------
        # VALIDATE NUMERIC COLUMNS
        # --------------------------------------------------

        numeric_columns = [
            "tenure",
            "MonthlyCharges",
            "TotalCharges",
        ]

        # IBM Telco CSV contains whitespace-only TotalCharges
        # values for some customers. Convert them to missing values.
        dataframe["TotalCharges"] = dataframe["TotalCharges"].replace(
            r"^\s*$",
            pd.NA,
            regex=True,
        )

        for column in numeric_columns:

            original = dataframe[column]

            converted = pd.to_numeric(
                original,
                errors="coerce",
            )

            invalid = original.notna() & converted.isna()

            if invalid.any():
                raise HTTPException(
                    status_code=400,
                    detail=f"Invalid numeric values found in {column}.",
                )

            dataframe[column] = converted

        # Tenure is required.
        if dataframe["tenure"].isna().any():
            raise HTTPException(
                status_code=400,
                detail="Tenure cannot contain missing values.",
            )

        # Monthly charges are required.
        if dataframe["MonthlyCharges"].isna().any():
            raise HTTPException(
                status_code=400,
                detail="MonthlyCharges cannot contain missing values.",
            )

        # Validate non-negative values.
        if (dataframe["tenure"] < 0).any():
            raise HTTPException(
                status_code=400,
                detail="Tenure cannot be negative.",
            )

        if (dataframe["tenure"] % 1 != 0).any():
            raise HTTPException(
                status_code=400,
                detail="Tenure must contain whole numbers.",
            )

        if (dataframe["MonthlyCharges"] < 0).any():
            raise HTTPException(
                status_code=400,
                detail="MonthlyCharges cannot be negative.",
            )

        if (dataframe["TotalCharges"].dropna() < 0).any():
            raise HTTPException(
                status_code=400,
                detail="TotalCharges cannot be negative.",
            )

        # --------------------------------------------------
        # VALIDATE CHURN VALUES
        # --------------------------------------------------

        churn_values = (
            dataframe["Churn"]
            .astype("string")
            .str.strip()
            .str.lower()
        )

        invalid_churn = ~churn_values.isin(["yes", "no"])

        if invalid_churn.any():
            raise HTTPException(
                status_code=400,
                detail="Churn must contain only Yes or No values.",
            )

        # --------------------------------------------------
        # CHECK EXISTING CUSTOMER IDs
        # --------------------------------------------------

        existing_ids = {
            row[0]
            for row in (
                db.query(Customer.external_id)
                .filter(Customer.dataset_id == dataset_id)
                .all()
            )
        }

        incoming_ids = set(customer_ids.tolist())

        duplicate_ids = existing_ids.intersection(incoming_ids)

        if duplicate_ids:
            raise HTTPException(
                status_code=409,
                detail="Some customer IDs already exist in this dataset.",
            )

        # --------------------------------------------------
        # CREATE CUSTOMER RECORDS
        # --------------------------------------------------

        customers = []

        for index, row in dataframe.iterrows():

            customer = Customer(
                dataset_id=dataset_id,

                external_id=customer_ids.iloc[index],

                tenure_months=int(row["tenure"]),

                monthly_charges=float(row["MonthlyCharges"]),

                total_charges=(
                    float(row["TotalCharges"])
                    if pd.notna(row["TotalCharges"])
                    else None
                ),

                contract_type=(
                    str(row["Contract"]).strip()
                    if "Contract" in dataframe.columns
                    and pd.notna(row["Contract"])
                    else None
                ),

                internet_service=(
                    str(row["InternetService"]).strip()
                    if "InternetService" in dataframe.columns
                    and pd.notna(row["InternetService"])
                    else None
                ),

                payment_method=(
                    str(row["PaymentMethod"]).strip()
                    if "PaymentMethod" in dataframe.columns
                    and pd.notna(row["PaymentMethod"])
                    else None
                ),

                churned=churn_values.iloc[index] == "yes",
            )

            customers.append(customer)

        # --------------------------------------------------
        # INSERT RECORDS IN BATCHES
        # --------------------------------------------------

        for start in range(0, len(customers), IMPORT_BATCH_SIZE):

            batch = customers[
                start:start + IMPORT_BATCH_SIZE
            ]

            db.add_all(batch)
            db.flush()

        # Update dataset status.
        dataset.status = "imported"

        # Commit all records and status together.
        db.commit()
        db.refresh(dataset)

        return {
            "message": "Dataset imported successfully.",
            "dataset_id": dataset.id,
            "filename": dataset.filename,
            "status": dataset.status,
            "total_rows": len(dataframe),
            "imported_customers": len(customers),
            "failed_customers": 0,
        }

    except HTTPException:
        db.rollback()
        raise

    except SQLAlchemyError as exc:
        db.rollback()

        raise HTTPException(
            status_code=500,
            detail="Database error while importing customer records.",
        ) from exc

    except Exception as exc:
        db.rollback()

        raise HTTPException(
            status_code=500,
            detail="Unexpected error while importing the dataset.",
        ) from exc


# --------------------------------------------------
# 4. UPLOAD DATASET
# --------------------------------------------------

@router.post("/upload", status_code=201)
def upload_dataset(
    file: UploadFile = File(...),
    industry: str = Form("telecom"),
    db: Session = Depends(get_db),
):
    if not file.filename:
        raise HTTPException(
            status_code=400,
            detail="Filename is required.",
        )

    if Path(file.filename).suffix.lower() != ".csv":
        raise HTTPException(
            status_code=400,
            detail="Only CSV files are supported.",
        )

    if industry.lower() != "telecom":
        raise HTTPException(
            status_code=400,
            detail="Currently, only the telecom industry is supported.",
        )

    safe_filename = Path(file.filename).name

    stored_filename = f"{uuid4().hex}_{safe_filename}"

    file_path = UPLOAD_DIR / stored_filename

    try:
        file.file.seek(0, 2)
        file_size = file.file.tell()
        file.file.seek(0)

        if file_size > MAX_FILE_SIZE:
            raise HTTPException(
                status_code=413,
                detail="File exceeds the 20 MB upload limit.",
            )

        with file_path.open("wb") as destination:
            shutil.copyfileobj(
                file.file,
                destination,
            )

        profile = profile_dataset(str(file_path))

        dataset = Dataset(
            filename=safe_filename,
            stored_filename=stored_filename,
            industry=industry.lower(),
            total_rows=profile["total_rows"],
            status="uploaded",
        )

        db.add(dataset)
        db.commit()
        db.refresh(dataset)

        return {
            "message": "Dataset uploaded successfully.",
            "dataset_id": dataset.id,
            "filename": dataset.filename,
            "stored_filename": dataset.stored_filename,
            "industry": dataset.industry,
            "total_rows": dataset.total_rows,
            "status": dataset.status,
            "profile": profile,
        }

    except HTTPException:
        file_path.unlink(missing_ok=True)
        raise

    except ValueError as exc:
        file_path.unlink(missing_ok=True)

        raise HTTPException(
            status_code=400,
            detail=str(exc),
        ) from exc

    except SQLAlchemyError as exc:
        db.rollback()
        file_path.unlink(missing_ok=True)

        raise HTTPException(
            status_code=500,
            detail="Database error while saving dataset metadata.",
        ) from exc

    except Exception as exc:
        db.rollback()
        file_path.unlink(missing_ok=True)

        raise HTTPException(
            status_code=500,
            detail="Unexpected error while uploading dataset.",
        ) from exc

    finally:
        file.file.close()
