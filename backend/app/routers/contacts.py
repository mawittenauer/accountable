from typing import Literal

from fastapi import APIRouter

from ..db import transaction
from ..repos import contacts as repo
from ..repos import deals as deal_repo
from ..schemas import ContactIn, ContactPatch, not_found
from ..services import deletes, records, timelines
from .common import Conn, Ctx, Params

router = APIRouter(prefix="/contacts", tags=["contacts"])


@router.get("")
def list_contacts(
    conn: Conn, params: Params, status: Literal["lead", "qualified", "customer"] | None = None
) -> dict:
    items, total = repo.list_(conn, status=status, **params.kwargs())
    return {"items": items, "total": total}


@router.post("", status_code=201)
def create_contact(conn: Conn, ctx: Ctx, body: ContactIn) -> dict:
    with transaction(conn):
        return records.create_contact(conn, ctx, body)


@router.get("/{id}")
def get_contact(conn: Conn, ctx: Ctx, id: int) -> dict:
    contact = repo.get(conn, id)
    if contact is None:
        raise not_found("Contact")
    deals, _ = deal_repo.list_(conn, ctx.today(), contact_id=id, sort="created_at", dir="desc", page_size=200)
    return {**contact, "deals": deals}


@router.patch("/{id}")
def update_contact(conn: Conn, ctx: Ctx, id: int, body: ContactPatch) -> dict:
    with transaction(conn):
        return records.update_contact(conn, ctx, id, body)


@router.get("/{id}/timeline")
def contact_timeline(conn: Conn, id: int, before: str | None = None) -> dict:
    if not repo.exists(conn, id):
        raise not_found("Contact")
    return timelines.for_contact(conn, id, before)


@router.get("/{id}/delete-impact")
def contact_delete_impact(conn: Conn, id: int) -> dict:
    return deletes.contact_impact(conn, id)


@router.delete("/{id}")
def delete_contact(conn: Conn, id: int) -> dict:
    with transaction(conn):
        return deletes.delete_contact(conn, id)
