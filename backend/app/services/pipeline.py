"""The board's data and totals (B6, spec concern 1)."""

from datetime import timedelta

import sqlalchemy as sa
from sqlalchemy.engine import Connection

from ..context import Context
from ..repos import deals as deal_repo
from ..stages import CLOSED_ON_BOARD_DAYS, OPEN_STAGES, STAGES
from ..tables import deals


def totals(conn: Connection, ctx: Context) -> dict:
    """Open value, expected revenue, number of deals and late deals: open deals only."""
    row = conn.execute(
        sa.select(
            sa.func.count(),
            sa.func.coalesce(sa.func.sum(deals.c.value_cents), 0),
            sa.func.coalesce(sa.func.sum(deals.c.value_cents * deals.c.probability), 0),
            sa.func.count().filter(deals.c.close_date < ctx.today()),
        ).where(deals.c.stage.in_(OPEN_STAGES))
    ).one()
    count, value, weighted, late = row
    return {
        "open_count": count,
        "open_value": value / 100,
        "expected": round(weighted / 100) / 100,
        "late_count": late,
    }


def board(conn: Connection, ctx: Context) -> dict:
    today = ctx.today()
    since = today - timedelta(days=CLOSED_ON_BOARD_DAYS)
    cards = deal_repo.board(conn, today, since)
    hidden = dict(
        conn.execute(
            sa.select(deals.c.stage, sa.func.count())
            .where(deals.c.stage.in_(["won", "lost"]), sa.or_(deals.c.close_date < since, deals.c.close_date.is_(None)))
            .group_by(deals.c.stage)
        ).all()
    )
    columns = []
    for stage in STAGES:
        in_column = [c for c in cards if c["stage"] == stage]
        columns.append(
            {
                "stage": stage,
                "deals": in_column,
                "count": len(in_column),
                "value": sum(c["value"] for c in in_column),
                "expected": round(sum(c["expected"] for c in in_column), 2),
                "more": hidden.get(stage, 0),
            }
        )
    return {"columns": columns, "totals": totals(conn, ctx), "closed_since": since}
