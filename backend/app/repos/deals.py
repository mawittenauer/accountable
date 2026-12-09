"""Deal queries."""

from datetime import date

import sqlalchemy as sa
from sqlalchemy.engine import Connection

from ..stages import OPEN_STAGES, STAGES, is_late
from ..tables import contacts, organizations
from ..tables import deals as t
from .common import one, order_by, paginate, search_clause

STAGE_ORDER = sa.case({s: i for i, s in enumerate(STAGES)}, value=t.c.stage)

SORTS = {
    "name": sa.func.lower(t.c.name),
    "organization": sa.func.lower(organizations.c.name),
    "contact": sa.func.lower(contacts.c.name),
    "stage": STAGE_ORDER,
    "value": t.c.value_cents,
    "probability": t.c.probability,
    "close_date": t.c.close_date,
    "created_at": t.c.created_at,
    "updated_at": t.c.updated_at,
}


def _select() -> sa.Select:
    return sa.select(
        *t.c,
        organizations.c.name.label("organization_name"),
        contacts.c.name.label("contact_name"),
        contacts.c.status.label("contact_status"),
    ).select_from(
        t.outerjoin(organizations, organizations.c.id == t.c.organization_id).outerjoin(
            contacts, contacts.c.id == t.c.contact_id
        )
    )


def to_api(row: dict, today: date) -> dict:
    """Money in dollars for the API, plus the late flag (B5)."""
    out = dict(row)
    cents = out.pop("value_cents")
    out["value"] = cents / 100
    out["expected"] = round(cents * out["probability"] / 100) / 100
    out["is_late"] = is_late(out["stage"], out["close_date"], today)
    return out


def list_(
    conn: Connection,
    today: date,
    q=None,
    stage=None,
    late=False,
    organization_id=None,
    contact_id=None,
    sort=None,
    dir=None,
    page=1,
    page_size=50,
) -> tuple[list[dict], int]:
    query = _select()
    if (clause := search_clause(q, t.c.name)) is not None:
        query = query.where(clause)
    if stage:
        query = query.where(t.c.stage == stage)
    if late:
        query = query.where(t.c.stage.in_(OPEN_STAGES), t.c.close_date < today)
    if organization_id is not None:
        query = query.where(t.c.organization_id == organization_id)
    if contact_id is not None:
        query = query.where(t.c.contact_id == contact_id)
    items, total = paginate(conn, query, order_by(SORTS, sort, dir, "created_at", t.c.id), page, page_size)
    return [to_api(r, today) for r in items], total


def get(conn: Connection, id: int, today: date) -> dict | None:
    row = one(conn, _select().where(t.c.id == id))
    return to_api(row, today) if row else None


def get_raw(conn: Connection, id: int) -> dict | None:
    return one(conn, sa.select(t).where(t.c.id == id))


def column(conn: Connection, stage: str) -> list[dict]:
    """A column's cards in order: id and position only."""
    rows = conn.execute(sa.select(t.c.id, t.c.position).where(t.c.stage == stage).order_by(t.c.position, t.c.id))
    return [dict(r._mapping) for r in rows]


def board(conn: Connection, today: date, closed_since: date) -> list[dict]:
    """Every open deal, plus Won and Lost closed on or after closed_since, in board order."""
    query = (
        _select()
        .where(
            sa.or_(
                t.c.stage.in_(OPEN_STAGES),
                sa.and_(t.c.stage.in_(["won", "lost"]), t.c.close_date >= closed_since),
            )
        )
        .order_by(STAGE_ORDER, t.c.position, t.c.id)
    )
    return [to_api(dict(r._mapping), today) for r in conn.execute(query)]


def min_position(conn: Connection, stage: str) -> float | None:
    return conn.execute(sa.select(sa.func.min(t.c.position)).where(t.c.stage == stage)).scalar()


def insert(conn: Connection, values: dict) -> int:
    return conn.execute(sa.insert(t).values(**values).returning(t.c.id)).scalar_one()


def update(conn: Connection, id: int, values: dict) -> None:
    conn.execute(sa.update(t).where(t.c.id == id).values(**values))


def set_positions(conn: Connection, positions: dict[int, float]) -> None:
    for id, position in positions.items():
        conn.execute(sa.update(t).where(t.c.id == id).values(position=position))


def delete(conn: Connection, id: int) -> None:
    conn.execute(sa.delete(t).where(t.c.id == id))


def exists(conn: Connection, id: int) -> bool:
    return conn.execute(sa.select(t.c.id).where(t.c.id == id)).first() is not None
