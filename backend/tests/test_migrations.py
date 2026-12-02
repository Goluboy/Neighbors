import os
import subprocess
import sys
from pathlib import Path

from sqlalchemy import create_engine, inspect, text


def test_user_ban_reason_migration_is_reversible(tmp_path):
    database_url = f"sqlite:///{tmp_path / 'neighbors.sqlite'}"
    engine = create_engine(database_url)
    with engine.begin() as connection:
        connection.execute(text("CREATE TABLE users (id INTEGER PRIMARY KEY, phone VARCHAR(20))"))

    environment = os.environ | {"DATABASE_URL": database_url}
    backend_dir = Path(__file__).parents[1]
    upgrade = subprocess.run(
        [sys.executable, "-m", "alembic", "upgrade", "head"],
        cwd=backend_dir,
        env=environment,
        capture_output=True,
        text=True,
    )
    assert upgrade.returncode == 0, upgrade.stderr
    assert "ban_reason" in {column["name"] for column in inspect(engine).get_columns("users")}

    downgrade = subprocess.run(
        [sys.executable, "-m", "alembic", "downgrade", "base"],
        cwd=backend_dir,
        env=environment,
        capture_output=True,
        text=True,
    )
    assert downgrade.returncode == 0, downgrade.stderr
    assert "ban_reason" not in {column["name"] for column in inspect(engine).get_columns("users")}
    engine.dispose()
