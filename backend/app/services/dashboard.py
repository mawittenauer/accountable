"""Every dashboard figure in one response (spec §4.4)."""

from datetime import date, datetime, timedelta

import sqlalchemy as sa
from sqlalchemy.engine import Connection

from ..context import Context
from ..repos import activities as activity_repo
from ..stages import FUNNEL_STAGES, OPEN_STAGES
from ..tables import activities, deals
from . import pipeline

FOLLOW_UP_DAYS = 7
FOLLOW_UP_LIMIT = 50
RECENT = 12


def _month_start(d: date, back: int = 0) -> date:
    index = d.year * 12 + (d.month - 1) - back
    return date(index // 12, index % 12 + 1, 1)


def months(today: date) -> list[date]:
    """The first day of each of the 12 months ending with this one, oldest first."""
    return [_month_start(today, back) for back in range(11, -1, -1)]


def _monthly(conn: Connection, stage: str, start: date, end: date) -> dict[tuple[int, int], tuple[int, int]]:
    year = sa.extract("year", deals.c.close_date)
    month = sa.extract("month", deals.c.close_date)
    rows = conn.execute(
        sa.select(year, month, sa.func.count(), sa.func.sum(deals.c.value_cents))
        .where(deals.c.stage == stage, deals.c.close_date >= start, deals.c.close_date < end)
        .group_by(year, month)
    )
    return {(int(y), int(m)): (n, cents or 0) for y, m, n, cents in rows}


def monthly(conn: Connection, ctx: Context) -> list[dict]:
    today = ctx.today()
    window = months(today)
    end = _month_start(today, -1)
    won = _monthly(conn, "won", window[0], end)
    lost = _monthly(conn, "lost", window[0], end)
    out = []
    for m in window:
        n_won, cents = won.get((m.year, m.month), (0, 0))
        n_lost, lost_cents = lost.get((m.year, m.month), (0, 0))
        out.append(
            {
                "month": m.strftime("%Y-%m"),
                "won_count": n_won,
                "won_value": cents / 100,
                "lost_count": n_lost,
                "lost_value": lost_cents / 100,
                "to_date": m.year == today.year and m.month == today.month,
            }
        )
    return out


def funnel(conn: Connection, ctx: Context) -> list[dict]:
    """Concern 2: the value that reached each stage, for deals created in the last 12 months.

    A deal counts at the furthest stage it reached and every stage before it. Won deals
    count at every stage; lost deals up to the stage they were in before they were lost."""
    start = datetime.combine(months(ctx.today())[0], datetime.min.time())
    lost_from = (
        sa.select(activities.c.meta["from"].as_string())
        .where(
            activities.c.deal_id == deals.c.id,
            activities.c.kind == "stage_change",
            activities.c.meta["to"].as_string() == "lost",
        )
        .order_by(activities.c.occurred_at.desc(), activities.c.id.desc())
        .limit(1)
        .scalar_subquery()
    )
    rows = conn.execute(
        sa.select(deals.c.stage, deals.c.value_cents, lost_from).where(deals.c.created_at >= start)
    )
    count = [0] * len(FUNNEL_STAGES)
    cents = [0] * len(FUNNEL_STAGES)
    for stage, value, was in rows:
        if stage == "lost":
            stage = was if was in OPEN_STAGES else "new"
        reached = FUNNEL_STAGES.index(stage)
        for i in range(reached + 1):
            count[i] += 1
            cents[i] += value
    top = cents[0] or 1
    return [
        {"stage": s, "count": count[i], "value": cents[i] / 100, "share": round(cents[i] / top, 4) if cents[0] else 0}
        for i, s in enumerate(FUNNEL_STAGES)
    ]


def open_by_stage(conn: Connection) -> list[dict]:
    rows = dict(
        (stage, (n, v, w))
        for stage, n, v, w in conn.execute(
            sa.select(
                deals.c.stage,
                sa.func.count(),
                sa.func.sum(deals.c.value_cents),
                sa.func.sum(deals.c.value_cents * deals.c.probability),
            )
            .where(deals.c.stage.in_(OPEN_STAGES))
            .group_by(deals.c.stage)
        )
    )
    out = []
    for stage in OPEN_STAGES:
        n, v, w = rows.get(stage, (0, 0, 0))
        out.append({"stage": stage, "count": n, "value": (v or 0) / 100, "expected": round((w or 0) / 100) / 100})
    return out


def win_rate(conn: Connection, ctx: Context) -> dict:
    """Won ÷ (won + lost), by number of deals closed in the last 12 months."""
    today = ctx.today()
    start, end = months(today)[0], _month_start(today, -1)
    counts = dict(
        conn.execute(
            sa.select(deals.c.stage, sa.func.count())
            .where(deals.c.stage.in_(["won", "lost"]), deals.c.close_date >= start, deals.c.close_date < end)
            .group_by(deals.c.stage)
        ).all()
    )
    won, lost = counts.get("won", 0), counts.get("lost", 0)
    return {"won": won, "lost": lost, "rate": round(won / (won + lost), 4) if won + lost else None}


def follow_ups(conn: Connection, ctx: Context) -> dict:
    """B9: not done; overdue before today, upcoming from today to today + 7."""
    today = ctx.today()
    horizon = today + timedelta(days=FOLLOW_UP_DAYS)
    base = activity_repo.select_with_names().where(
        activities.c.follow_up_date.is_not(None), activities.c.done == sa.false()
    )
    overdue_where = activities.c.follow_up_date < today
    upcoming_where = sa.and_(activities.c.follow_up_date >= today, activities.c.follow_up_date <= horizon)
    order = (activities.c.follow_up_date, activities.c.id)

    def count(where) -> int:
        return conn.execute(
            sa.select(sa.func.count()).select_from(activities).where(
                activities.c.follow_up_date.is_not(None), activities.c.done == sa.false(), where
            )
        ).scalar_one()

    def items(where) -> list[dict]:
        rows = conn.execute(base.where(where).order_by(*order).limit(FOLLOW_UP_LIMIT))
        return [{**dict(r._mapping), "days": (r.follow_up_date - today).days} for r in rows]

    return {
        "overdue": items(overdue_where),
        "upcoming": items(upcoming_where),
        "overdue_count": count(overdue_where),
        "upcoming_count": count(upcoming_where),
    }


def recent(conn: Connection) -> list[dict]:
    query = activity_repo.select_with_names().order_by(
        activities.c.occurred_at.desc(), activities.c.id.desc()
    )
    return [dict(r._mapping) for r in conn.execute(query.limit(RECENT))]


def won_this_month(conn: Connection, ctx: Context) -> dict:
    today = ctx.today()
    n, cents = conn.execute(
        sa.select(sa.func.count(), sa.func.coalesce(sa.func.sum(deals.c.value_cents), 0)).where(
            deals.c.stage == "won",
            deals.c.close_date >= _month_start(today),
            deals.c.close_date < _month_start(today, -1),
        )
    ).one()
    return {"count": n, "value": cents / 100}


def dashboard(conn: Connection, ctx: Context) -> dict:
    return {
        "today": ctx.today(),
        "pipeline": pipeline.totals(conn, ctx),
        "won_this_month": won_this_month(conn, ctx),
        "win_rate": win_rate(conn, ctx),
        "monthly": monthly(conn, ctx),
        "funnel": funnel(conn, ctx),
        "open_by_stage": open_by_stage(conn),
        "follow_ups": follow_ups(conn, ctx),
        "recent": recent(conn),
    }
