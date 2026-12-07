from fastapi import APIRouter

from ..services import dashboard
from .common import Conn, Ctx

router = APIRouter(tags=["dashboard"])


@router.get("/dashboard")
def get_dashboard(conn: Conn, ctx: Ctx) -> dict:
    return dashboard.dashboard(conn, ctx)


@router.get("/context")
def get_context_info(ctx: Ctx) -> dict:
    """What the browser needs to agree with the server: today's date."""
    return {"today": ctx.today()}
