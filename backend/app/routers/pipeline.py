from fastapi import APIRouter

from ..services import pipeline
from .common import Conn, Ctx

router = APIRouter(tags=["pipeline"])


@router.get("/pipeline")
def get_pipeline(conn: Conn, ctx: Ctx) -> dict:
    return pipeline.board(conn, ctx)
