"""Shared bits of the HTTP layer."""

from typing import Annotated

from fastapi import Depends, Query
from sqlalchemy.engine import Connection

from ..context import Context, get_context
from ..db import get_conn

Conn = Annotated[Connection, Depends(get_conn)]
Ctx = Annotated[Context, Depends(get_context)]


class ListParams:
    def __init__(
        self,
        q: str | None = None,
        sort: str | None = None,
        dir: Annotated[str, Query(pattern="^(asc|desc)$")] = "asc",
        page: Annotated[int, Query(ge=1)] = 1,
        page_size: Annotated[int, Query(ge=1, le=200)] = 50,
    ) -> None:
        self.q, self.sort, self.dir, self.page, self.page_size = q, sort, dir, page, page_size

    def kwargs(self) -> dict:
        return {"q": self.q, "sort": self.sort, "dir": self.dir, "page": self.page, "page_size": self.page_size}


Params = Annotated[ListParams, Depends()]
