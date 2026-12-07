from fastapi import APIRouter

from ..db import transaction
from ..repos import contacts as contact_repo
from ..repos import deals as deal_repo
from ..repos import organizations as repo
from ..schemas import OrganizationIn, OrganizationPatch, not_found
from ..services import deletes, records, timelines
from .common import Conn, Ctx, Params

router = APIRouter(prefix="/organizations", tags=["organizations"])


@router.get("")
def list_organizations(conn: Conn, params: Params) -> dict:
    items, total = repo.list_(conn, **params.kwargs())
    return {"items": items, "total": total}


@router.post("", status_code=201)
def create_organization(conn: Conn, ctx: Ctx, body: OrganizationIn) -> dict:
    with transaction(conn):
        return records.create_organization(conn, ctx, body)


@router.get("/{id}")
def get_organization(conn: Conn, ctx: Ctx, id: int) -> dict:
    org = repo.get(conn, id)
    if org is None:
        raise not_found("Organization")
    contacts, _ = contact_repo.list_(conn, organization_id=id, page_size=200)
    deals, _ = deal_repo.list_(conn, ctx.today(), organization_id=id, sort="created_at", dir="desc", page_size=200)
    return {**org, "contacts": contacts, "deals": deals}


@router.patch("/{id}")
def update_organization(conn: Conn, ctx: Ctx, id: int, body: OrganizationPatch) -> dict:
    with transaction(conn):
        return records.update_organization(conn, ctx, id, body)


@router.get("/{id}/timeline")
def organization_timeline(conn: Conn, id: int, before: str | None = None) -> dict:
    if not repo.exists(conn, id):
        raise not_found("Organization")
    return timelines.for_organization(conn, id, before)


@router.get("/{id}/delete-impact")
def organization_delete_impact(conn: Conn, id: int) -> dict:
    return deletes.organization_impact(conn, id)


@router.delete("/{id}")
def delete_organization(conn: Conn, id: int) -> dict:
    with transaction(conn):
        return deletes.delete_organization(conn, id)
