from typing import Literal

from fastapi import APIRouter

from ..db import transaction
from ..repos import deals as repo
from ..schemas import DealIn, DealPatch, MoveIn, not_found
from ..services import deals as deal_service
from ..services import deletes, pipeline, records, timelines
from .common import Conn, Ctx, Params

router = APIRouter(prefix="/deals", tags=["deals"])

StageParam = Literal["new", "qualified", "proposal", "negotiation", "won", "lost"]


@router.get("")
def list_deals(
    conn: Conn,
    ctx: Ctx,
    params: Params,
    stage: StageParam | None = None,
    late: bool = False,
) -> dict:
    items, total = repo.list_(conn, ctx.today(), stage=stage, late=late, **params.kwargs())
    return {"items": items, "total": total}


@router.post("", status_code=201)
def create_deal(conn: Conn, ctx: Ctx, body: DealIn) -> dict:
    with transaction(conn):
        return records.create_deal(conn, ctx, body)


@router.get("/{id}")
def get_deal(conn: Conn, ctx: Ctx, id: int) -> dict:
    deal = repo.get(conn, id, ctx.today())
    if deal is None:
        raise not_found("Deal")
    return deal


@router.patch("/{id}")
def update_deal(conn: Conn, ctx: Ctx, id: int, body: DealPatch) -> dict:
    with transaction(conn):
        return records.update_deal(conn, ctx, id, body)


@router.post("/{id}/move")
def move_deal(conn: Conn, ctx: Ctx, id: int, body: MoveIn) -> dict:
    with transaction(conn):
        result = deal_service.move(conn, ctx, id, body.stage, body.before_id, body.after_id)
        return {**result, "totals": pipeline.totals(conn, ctx)}


@router.get("/{id}/timeline")
def deal_timeline(conn: Conn, id: int, before: str | None = None) -> dict:
    if not repo.exists(conn, id):
        raise not_found("Deal")
    return timelines.for_deal(conn, id, before)


@router.get("/{id}/delete-impact")
def deal_delete_impact(conn: Conn, id: int) -> dict:
    return deletes.deal_impact(conn, id)


@router.delete("/{id}")
def delete_deal(conn: Conn, id: int) -> dict:
    with transaction(conn):
        return deletes.delete_deal(conn, id)
