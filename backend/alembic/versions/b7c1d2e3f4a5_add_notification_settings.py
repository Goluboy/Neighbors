"""add notification settings

Revision ID: b7c1d2e3f4a5
Revises: a14b3d9c6e20
"""

import sqlalchemy as sa

from alembic import op

revision = "b7c1d2e3f4a5"
down_revision = "a14b3d9c6e20"
branch_labels = None
depends_on = None


def upgrade():
    op.create_table(
        "notification_settings",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("user_id", sa.Integer(), sa.ForeignKey("users.id"), nullable=False),
        sa.Column("email_enabled", sa.Boolean(), nullable=False, server_default=sa.true()),
        sa.Column("push_enabled", sa.Boolean(), nullable=False, server_default=sa.true()),
        sa.Column("types", sa.JSON(), nullable=False),
        sa.Column(
            "updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()
        ),
        sa.UniqueConstraint("user_id"),
    )
    op.create_index("ix_notification_settings_user_id", "notification_settings", ["user_id"])


def downgrade():
    op.drop_index("ix_notification_settings_user_id", table_name="notification_settings")
    op.drop_table("notification_settings")
