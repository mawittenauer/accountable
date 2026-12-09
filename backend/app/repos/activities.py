"""Activity queries. Timelines live in services/timelines.py."""

import sqlalchemy as sa
from sqlalchemy.engine import Connection

from ..tables import activities as t
from ..tables import contacts, deals
from .common import one


def select_with_names() -> sa.Select:
    return sa.select(
        *t.c,
        contacts.c.name.label("contact_name"),
        deals.c.name.label("deal_name"),
    ).select_from(t.outerjoin(contacts, contacts.c.id == t.c.contact_id).outerjoin(deals, deals.c.id == t.c.deal_id))


def get(conn: Connection, id: int) -> dict | None:
    return one(conn, select_with_names().where(t.c.id == id))


def insert(conn: Connection, values: dict) -> int:
    return conn.execute(sa.insert(t).values(**values).returning(t.c.id)).scalar_one()


def update(conn: Connection, id: int, values: dict) -> None:
    conn.execute(sa.update(t).where(t.c.id == id).values(**values))


def delete(conn: Connection, id: int) -> None:
    conn.execute(sa.delete(t).where(t.c.id == id))
