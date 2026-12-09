"""Timelines for contacts, deals and organizations, newest first, paged by cursor (B7, B8)."""

from datetime import datetime

import sqlalchemy as sa
from sqlalchemy.engine import Connection

from ..repos import activities as activity_repo
from ..schemas import AppError
from ..tables import activities as t
from ..tables import contacts, deals

PAGE = 50


def _cursor(entry: dict) -> str:
    return f"{entry['occurred_at'].isoformat()}_{entry['id']}"


def _parse(before: str) -> tuple[datetime, int]:
    try:
        when, id = before.rsplit("_", 1)
        return datetime.fromisoformat(when), int(id)
    except ValueError as e:
        raise AppError(422, "validation", "That page link isn't valid", {"before": "Invalid cursor"}) from e


def _page(conn: Connection, where: sa.ColumnElement, before: str | None, limit: int = PAGE) -> dict:
    query = activity_repo.select_with_names().where(where)
    if before:
        when, id = _parse(before)
        query = query.where(sa.or_(t.c.occurred_at < when, sa.and_(t.c.occurred_at == when, t.c.id < id)))
    rows = conn.execute(query.order_by(t.c.occurred_at.desc(), t.c.id.desc()).limit(limit + 1))
    items = [dict(r._mapping) for r in rows]
    more = len(items) > limit
    items = items[:limit]
    return {"items": items, "next_cursor": _cursor(items[-1]) if more else None}


def for_contact(conn: Connection, id: int, before: str | None = None) -> dict:
    return _page(conn, t.c.contact_id == id, before)


def for_deal(conn: Connection, id: int, before: str | None = None) -> dict:
    return _page(conn, t.c.deal_id == id, before)


def for_organization(conn: Connection, id: int, before: str | None = None) -> dict:
    """Every entry from its current contacts and deals; one query, so no duplicates."""
    contact_ids = sa.select(contacts.c.id).where(contacts.c.organization_id == id)
    deal_ids = sa.select(deals.c.id).where(deals.c.organization_id == id)
    return _page(conn, sa.or_(t.c.contact_id.in_(contact_ids), t.c.deal_id.in_(deal_ids)), before)
