"""The request context: "today" now, and "the current user" once there is sign-in."""

from dataclasses import dataclass
from datetime import UTC, date, datetime

from . import config


@dataclass(frozen=True)
class Context:
    fixed_today: date | None = None

    def today(self) -> date:
        """Every rule that needs today's date asks here (spec §4.8)."""
        return self.fixed_today or config.today_override() or date.today()

    def now(self) -> datetime:
        """Now, in UTC without a time zone, as stored in the database.

        With a fixed today, the time of day is kept so entries still sort in order."""
        real = datetime.now(UTC).replace(tzinfo=None)
        fixed = self.fixed_today or config.today_override()
        return datetime.combine(fixed, real.time()) if fixed else real


def get_context() -> Context:
    return Context()
