"""The top bar's "Search everything"."""

from typing import Annotated

from fastapi import APIRouter, Query

from ..repos import contacts, deals, organizations
from .common import Conn, Ctx

router = APIRouter(tags=["search"])


@router.get("/search")
def search(conn: Conn, ctx: Ctx, q: str = "", limit: Annotated[int, Query(ge=1, le=20)] = 5) -> dict:
    if not q.strip():
        return {"organizations": [], "contacts": [], "deals": []}
    orgs, _ = organizations.list_(conn, q=q, page_size=limit)
    people, _ = contacts.list_(conn, q=q, page_size=limit)
    found, _ = deals.list_(conn, ctx.today(), q=q, sort="name", page_size=limit)
    return {
        "organizations": [{"id": o["id"], "name": o["name"], "detail": o["industry"]} for o in orgs],
        "contacts": [{"id": c["id"], "name": c["name"], "detail": c["organization_name"]} for c in people],
        "deals": [
            {"id": d["id"], "name": d["name"], "detail": d["organization_name"], "stage": d["stage"]} for d in found
        ],
    }
