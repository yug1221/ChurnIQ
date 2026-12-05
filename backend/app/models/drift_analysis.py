
from datetime import datetime
from typing import Any

from sqlalchemy import (
    Integer,
    String,
    DateTime,
    JSON,
    ForeignKey,
    func,
)
from sqlalchemy.orm import Mapped, mapped_column

from backend.app.core.database import Base


class DriftAnalysis(Base):
    __tablename__ = "drift_analyses"

    id: Mapped[int] = mapped_column(
        Integer,
        primary_key=True,
        index=True,
    )

    dataset_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("datasets.id"),
        nullable=False,
        index=True,
    )

    incoming_filename: Mapped[str] = mapped_column(
        String(255),
        nullable=False,
    )

    reference_records: Mapped[int] = mapped_column(
        Integer,
        nullable=False,
    )

    incoming_records: Mapped[int] = mapped_column(
        Integer,
        nullable=False,
    )

    overall_drift_level: Mapped[str] = mapped_column(
        String(20),
        nullable=False,
        index=True,
    )

    features_analyzed: Mapped[int] = mapped_column(
        Integer,
        nullable=False,
    )

    drift_summary: Mapped[dict[str, Any]] = mapped_column(
        JSON,
        nullable=False,
    )

    feature_results: Mapped[list[dict[str, Any]]] = mapped_column(
        JSON,
        nullable=False,
    )

    method: Mapped[str] = mapped_column(
        String(100),
        default="Population Stability Index (PSI)",
        nullable=False,
    )

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False,
    )
