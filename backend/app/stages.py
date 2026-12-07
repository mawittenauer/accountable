"""Pipeline stages: order, usual probabilities, open or closed, and the late rule."""

from datetime import date

STAGES = ["new", "qualified", "proposal", "negotiation", "won", "lost"]
OPEN_STAGES = ["new", "qualified", "proposal", "negotiation"]
CLOSED_STAGES = ["won", "lost"]
FUNNEL_STAGES = ["new", "qualified", "proposal", "negotiation", "won"]

LABELS = {
    "new": "New",
    "qualified": "Qualified",
    "proposal": "Proposal",
    "negotiation": "Negotiation",
    "won": "Won",
    "lost": "Lost",
}

PROBABILITY = {"new": 10, "qualified": 20, "proposal": 40, "negotiation": 60, "won": 100, "lost": 0}

CONTACT_STATUSES = ["lead", "qualified", "customer"]
ACTIVITY_KINDS = ["note", "call", "email"]
SYSTEM_KINDS = ["stage_change", "status_change"]

# How long Won and Lost cards stay on the board (spec concern 1).
CLOSED_ON_BOARD_DAYS = 90


def is_open(stage: str) -> bool:
    return stage in OPEN_STAGES


def is_late(stage: str, close_date: date | None, today: date) -> bool:
    """B5: still open, and the close date is before today."""
    return is_open(stage) and close_date is not None and close_date < today
