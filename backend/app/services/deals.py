"""Moving a deal: stage, position, probability, close date, the contact becoming
a customer, and the timeline entries (B2–B4, B14, spec concern 3)."""

from sqlalchemy.engine import Connection

from ..context import Context
from ..repos import activities as activity_repo
from ..repos import contacts as contact_repo
from ..repos import deals as deal_repo
from ..schemas import AppError, not_found
from ..stages import LABELS, PROBABILITY

MIN_GAP = 1e-6
STEP = 1.0


def top_position(conn: Connection, stage: str) -> float:
    lowest = deal_repo.min_position(conn, stage)
    return 0.0 if lowest is None else lowest - STEP


def make_customer(conn: Connection, ctx: Context, contact_id: int, deal_id: int) -> dict | None:
    """B4: a won deal's main contact becomes a customer, once, with a timeline entry."""
    contact = contact_repo.get(conn, contact_id)
    if contact is None or contact["status"] == "customer":
        return None
    now = ctx.now()
    contact_repo.update(conn, contact_id, {"status": "customer", "updated_at": now})
    activity_repo.insert(
        conn,
        {
            "kind": "status_change",
            "description": "Became a customer",
            "occurred_at": now,
            "contact_id": contact_id,
            "deal_id": None,
            "meta": {"from": contact["status"], "to": "customer", "deal_id": deal_id},
            "created_at": now,
            "updated_at": now,
        },
    )
    return contact_repo.get(conn, contact_id)


def change_stage(
    conn: Connection, ctx: Context, deal_id: int, stage: str, position: float
) -> dict | None:
    """Apply a stage change. Returns the contact if they became a customer."""
    deal = deal_repo.get_raw(conn, deal_id)
    old = deal["stage"]
    now = ctx.now()
    values = {"stage": stage, "position": position, "probability": PROBABILITY[stage], "updated_at": now}
    if stage in ("won", "lost"):
        values["close_date"] = ctx.today()  # B4
    # Concern 3: moving back out of Won or Lost keeps the close date and the contact's status.
    deal_repo.update(conn, deal_id, values)
    activity_repo.insert(  # B3
        conn,
        {
            "kind": "stage_change",
            "description": f"Moved from {LABELS[old]} to {LABELS[stage]}",
            "occurred_at": now,
            "contact_id": deal["contact_id"],
            "deal_id": deal_id,
            "meta": {"from": old, "to": stage},
            "created_at": now,
            "updated_at": now,
        },
    )
    if stage == "won" and deal["contact_id"]:
        return make_customer(conn, ctx, deal["contact_id"], deal_id)
    return None


def _position_between(
    conn: Connection, deal_id: int, stage: str, before_id: int | None, after_id: int | None
) -> float:
    """B14: the midpoint of the cards it was dropped between; renumber if they're too close.

    before_id is the card that ends up just above, after_id the one just below."""
    column = [c for c in deal_repo.column(conn, stage) if c["id"] != deal_id]
    index = {c["id"]: i for i, c in enumerate(column)}
    for neighbour in (before_id, after_id):
        if neighbour is not None and neighbour not in index:
            raise AppError(422, "validation", "That card isn't in this column")

    if before_id is not None:
        slot = index[before_id] + 1
    elif after_id is not None:
        slot = index[after_id]
    else:
        slot = 0  # dropped with no neighbours named: the top
    above = column[slot - 1]["position"] if slot > 0 else None
    below = column[slot]["position"] if slot < len(column) else None

    if above is None and below is None:
        return 0.0
    if above is None:
        return below - STEP
    if below is None:
        return above + STEP
    if below - above >= MIN_GAP * 2:
        return (above + below) / 2

    # Too close: renumber the column with room for the card at its slot.
    renumbered = {c["id"]: float(i if i < slot else i + 1) for i, c in enumerate(column)}
    deal_repo.set_positions(conn, renumbered)
    return float(slot)


def move(
    conn: Connection, ctx: Context, deal_id: int, stage: str, before_id: int | None, after_id: int | None
) -> dict:
    """POST /deals/{id}/move: everything in one transaction (the caller's)."""
    deal = deal_repo.get_raw(conn, deal_id)
    if deal is None:
        raise not_found("Deal")
    position = _position_between(conn, deal_id, stage, before_id, after_id)
    contact = None
    if stage != deal["stage"]:
        contact = change_stage(conn, ctx, deal_id, stage, position)
    else:
        deal_repo.update(conn, deal_id, {"position": position, "updated_at": ctx.now()})
    return {"deal": deal_repo.get(conn, deal_id, ctx.today()), "contact": contact}
