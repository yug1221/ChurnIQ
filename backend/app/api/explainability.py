
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from backend.app.core.database import get_db
from backend.app.services.explainability_service import (
    get_global_explanations,
    get_customer_explanation,
)

router = APIRouter(
    prefix="/api/explainability",
    tags=["Explainability"],
)


# --------------------------------------------------
# 1. GLOBAL FEATURE IMPORTANCE
# --------------------------------------------------

@router.get("/global")
def get_global_feature_importance(
    dataset_id: int = Query(1, ge=1),
    db: Session = Depends(get_db),
):
    try:
        return get_global_explanations(
            dataset_id=dataset_id,
            db=db,
        )

    except ValueError as error:
        raise HTTPException(
            status_code=404,
            detail=str(error),
        )

    except FileNotFoundError as error:
        raise HTTPException(
            status_code=500,
            detail=str(error),
        )

    except Exception as error:
        raise HTTPException(
            status_code=500,
            detail=f"Explainability analysis failed: {str(error)}",
        )


# --------------------------------------------------
# 2. INDIVIDUAL CUSTOMER EXPLANATION
# --------------------------------------------------

@router.get("/customer/{customer_id}")
def get_individual_customer_explanation(
    customer_id: int,
    db: Session = Depends(get_db),
):
    try:
        return get_customer_explanation(
            customer_id=customer_id,
            db=db,
        )

    except ValueError as error:
        raise HTTPException(
            status_code=404,
            detail=str(error),
        )

    except FileNotFoundError as error:
        raise HTTPException(
            status_code=500,
            detail=str(error),
        )

    except Exception as error:
        raise HTTPException(
            status_code=500,
            detail=f"Customer explanation failed: {str(error)}",
        )
