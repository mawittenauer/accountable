"""Settings read from the environment."""

import os
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
DEFAULT_DB = ROOT / "data" / "accountable.db"


def database_url() -> str:
    return os.environ.get("DATABASE_URL") or f"sqlite:///{DEFAULT_DB.as_posix()}"


def today_override() -> date | None:
    """ACCOUNTABLE_TODAY fixes "today" for tests (YYYY-MM-DD)."""
    value = os.environ.get("ACCOUNTABLE_TODAY")
    return date.fromisoformat(value) if value else None
