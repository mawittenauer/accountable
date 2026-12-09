"""Contact queries."""

import sqlalchemy as sa
from sqlalchemy.engine import Connection

from ..tables import contacts as t
from ..tables import deals, organizations
from .common import one, order_by, paginate, search_clause

deal_count = sa.select(sa.func.count()).where(deals.c.contact_id == t.c.id).scalar_subquery()
STATUS_ORDER = sa.case({"lead": 0, "qualified": 1, "customer": 2}, value=t.c.status)

SORTS = {
    "name": sa.func.lower(t.c.name),
    "email": sa.func.lower(t.c.email),
    "phone": t.c.phone,
    "job_title": sa.func.lower(t.c.job_title),
    "organization": sa.func.lower(organizations.c.name),
    "status": STATUS_ORDER,
    "deal_count": deal_count,
    "created_at": t.c.created_at,
    "updated_at": t.c.updated_at,
}


def _select() -> sa.Select:
    return sa.select(
        *t.c,
        organizations.c.name.label("organization_name"),
        deal_count.label("deal_count"),
    ).select_from(t.outerjoin(organizations, organizations.c.id == t.c.organization_id))


def list_(
    conn: Connection, q=None, status=None, organization_id=None, sort=None, dir=None, page=1, page_size=50
) -> tuple[list[dict], int]:
    query = _select()
    if (clause := search_clause(q, t.c.name, t.c.email)) is not None:
        query = query.where(clause)
    if status:
        query = query.where(t.c.status == status)
    if organization_id is not None:
        query = query.where(t.c.organization_id == organization_id)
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
