"""Organization queries."""

import sqlalchemy as sa
from sqlalchemy.engine import Connection

from ..tables import contacts, deals
from ..tables import organizations as t
from .common import one, order_by, paginate, search_clause

contact_count = sa.select(sa.func.count()).where(contacts.c.organization_id == t.c.id).scalar_subquery()
deal_count = sa.select(sa.func.count()).where(deals.c.organization_id == t.c.id).scalar_subquery()

SORTS = {
    "name": sa.func.lower(t.c.name),
    "industry": sa.func.lower(t.c.industry),
    "website": sa.func.lower(t.c.website),
    "contact_count": contact_count,
    "deal_count": deal_count,
    "created_at": t.c.created_at,
    "updated_at": t.c.updated_at,
}


def _select() -> sa.Select:
    return sa.select(*t.c, contact_count.label("contact_count"), deal_count.label("deal_count"))


def list_(conn: Connection, q=None, sort=None, dir=None, page=1, page_size=50) -> tuple[list[dict], int]:
    query = _select()
    if (clause := search_clause(q, t.c.name, t.c.industry)) is not None:
        query = query.where(clause)
    return paginate(conn, query, order_by(SORTS, sort, dir, "name", t.c.id), page, page_size)


def get(conn: Connection, id: int) -> dict | None:
    return one(conn, _select().where(t.c.id == id))


def insert(conn: Connection, values: dict) -> int:
    return conn.execute(sa.insert(t).values(**values).returning(t.c.id)).scalar_one()


def update(conn: Connection, id: int, values: dict) -> None:
    conn.execute(sa.update(t).where(t.c.id == id).values(**values))


def delete(conn: Connection, id: int) -> None:
    conn.execute(sa.delete(t).where(t.c.id == id))


def exists(conn: Connection, id: int) -> bool:
    return conn.execute(sa.select(t.c.id).where(t.c.id == id)).first() is not None
