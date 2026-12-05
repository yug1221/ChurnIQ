
from datetime import datetime

from sqlalchemy import String, Integer, DateTime, func
from sqlalchemy.orm import Mapped, mapped_column

from backend.app.core.database import Base


class Dataset(Base):
    __tablename__ = "datasets"

    id: Mapped[int] = mapped_column(
        Integer, primary_key=True, index=True
    )

    filename: Mapped[str] = mapped_column(
        String(255), nullable=False
    )

    stored_filename: Mapped[str | None] = mapped_column(
        String(255), nullable=True
    )

    industry: Mapped[str] = mapped_column(
        String(50), default="telecom"
    )

    total_rows: Mapped[int] = mapped_column(
        Integer, default=0
    )

    status: Mapped[str] = mapped_column(
        String(30), default="uploaded"
    )

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now()
    )
