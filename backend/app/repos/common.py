"""Shared query helpers: case-insensitive search, allowed sorts and paging."""

from collections.abc import Mapping
from typing import Literal

import sqlalchemy as sa
from sqlalchemy.engine import Connection

from ..schemas import AppError

MAX_PAGE_SIZE = 200
SortDir = Literal["asc", "desc"]


def search_clause(q: str | None, *columns: sa.ColumnElement) -> sa.ColumnElement | None:
    """Partial, case-insensitive match on any of the columns (LIKE, works on Postgres too)."""
    if not q or not q.strip():
        return None
    needle = q.strip().lower()
    return sa.or_(*(sa.func.lower(col).contains(needle, autoescape=True) for col in columns))


def order_by(
    sort_map: Mapping[str, sa.ColumnElement], sort: str | None, direction: str | None, default: str, id_col
) -> list:
    key = sort or default
    if key not in sort_map:
        raise AppError(422, "validation", f"Can't sort by {key}", {"sort": f"Choose one of: {', '.join(sort_map)}"})
    col = sort_map[key]
    if direction == "desc":
        return [col.desc().nulls_last(), id_col.desc()]
    return [col.asc().nulls_last(), id_col.asc()]


def paginate(conn: Connection, query: sa.Select, ordering: list, page: int, page_size: int) -> tuple[list[dict], int]:
    page = max(page, 1)
    page_size = min(max(page_size, 1), MAX_PAGE_SIZE)
    total = conn.execute(sa.select(sa.func.count()).select_from(query.order_by(None).subquery())).scalar_one()
    rows = conn.execute(query.order_by(*ordering).limit(page_size).offset((page - 1) * page_size))
    return [dict(r._mapping) for r in rows], total


def found(record: dict | None) -> dict:
    """A record the caller knows is there, such as one it has just written."""
    if record is None:
        raise LookupError("Expected record is missing")
    return record


def one(conn: Connection, query: sa.Select) -> dict | None:
    row = conn.execute(query).first()
    return dict(row._mapping) if row else None
