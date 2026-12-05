from datetime import datetime
from typing import TYPE_CHECKING, Optional

from sqlalchemy import DateTime, Float, ForeignKey, Integer, String, Text, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.database import Base

if TYPE_CHECKING:
    from app.models.upload import Upload


class Prediction(Base):
    __tablename__ = "predictions"

    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    upload_id: Mapped[int] = mapped_column(
        ForeignKey("uploads.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    model_version: Mapped[str] = mapped_column(String(50), nullable=False)
    predicted_class: Mapped[str] = mapped_column(String(50), nullable=False)
    confidence: Mapped[float] = mapped_column(Float, nullable=False)
    prob_bleaching: Mapped[float] = mapped_column(Float, nullable=False, default=0.0)
    prob_dead: Mapped[float] = mapped_column(Float, nullable=False, default=0.0)
    prob_healthy: Mapped[float] = mapped_column(Float, nullable=False, default=0.0)
    inference_ms: Mapped[float] = mapped_column(Float, nullable=False)
    detection_count: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    raw_output: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    verified_class: Mapped[Optional[str]] = mapped_column(String(50), nullable=True)
    verified_by: Mapped[Optional[int]] = mapped_column(
        ForeignKey("users.id", ondelete="SET NULL"),
        nullable=True,
    )
    verified_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    verification_note: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False,
    )

    # Relationship
    upload: Mapped["Upload"] = relationship("Upload", back_populates="predictions")

    def __repr__(self) -> str:
        return (
            f"<Prediction id={self.id} upload_id={self.upload_id} "
            f"class={self.predicted_class!r} conf={self.confidence:.3f}>"
        )
