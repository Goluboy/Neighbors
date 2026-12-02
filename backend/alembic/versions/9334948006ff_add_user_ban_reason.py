"""add user ban reason

Revision ID: 9334948006ff
Revises:
"""

import sqlalchemy as sa

from alembic import op

revision = "9334948006ff"
down_revision = None
branch_labels = None
depends_on = None


def upgrade():
    op.add_column("users", sa.Column("ban_reason", sa.Text(), nullable=True))


def downgrade():
    op.drop_column("users", "ban_reason")
