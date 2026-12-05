"""add prediction verification fields

Revision ID: 0002
Revises: 0001
Create Date: 2026-12-01 16:05:00.000000
"""
from typing import Sequence, Union
from alembic import op
import sqlalchemy as sa

revision: str = "0002"
down_revision: Union[str, None] = "0001"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    bind = op.get_bind()
    existing_cols = {c["name"] for c in sa.inspect(bind).get_columns("predictions")}
    if "verified_class" not in existing_cols:
        op.add_column("predictions", sa.Column("verified_class", sa.String(length=50), nullable=True))
    if "verified_by" not in existing_cols:
        op.add_column("predictions", sa.Column("verified_by", sa.Integer(), nullable=True))
    if "verified_at" not in existing_cols:
        op.add_column("predictions", sa.Column("verified_at", sa.DateTime(timezone=True), nullable=True))
    if "verification_note" not in existing_cols:
        op.add_column("predictions", sa.Column("verification_note", sa.Text(), nullable=True))


def downgrade() -> None:
    bind = op.get_bind()
    existing_cols = {c["name"] for c in sa.inspect(bind).get_columns("predictions")}
    for col in ("verification_note", "verified_at", "verified_by", "verified_class"):
        if col in existing_cols:
            op.drop_column("predictions", col)
