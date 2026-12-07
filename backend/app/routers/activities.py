from fastapi import APIRouter

from ..db import transaction
from ..repos import activities as repo
from ..schemas import ActivityIn, ActivityPatch, DoneIn, not_found
from ..services import records
from .common import Conn, Ctx

router = APIRouter(prefix="/activities", tags=["activities"])


@router.post("", status_code=201)
def create_activity(conn: Conn, ctx: Ctx, body: ActivityIn) -> dict:
    with transaction(conn):
        return records.create_activity(conn, ctx, body)


@router.get("/{id}")
def get_activity(conn: Conn, id: int) -> dict:
    activity = repo.get(conn, id)
    if activity is None:
        raise not_found("Activity")
    return activity


@router.patch("/{id}")
def update_activity(conn: Conn, ctx: Ctx, id: int, body: ActivityPatch) -> dict:
    with transaction(conn):
        return records.update_activity(conn, ctx, id, body)


@router.patch("/{id}/done")
def mark_done(conn: Conn, ctx: Ctx, id: int, body: DoneIn | None = None) -> dict:
    with transaction(conn):
        return records.set_done(conn, ctx, id, body.done if body else True)


@router.delete("/{id}", status_code=204)
def delete_activity(conn: Conn, id: int) -> None:
    with transaction(conn):
        records.delete_activity(conn, id)
