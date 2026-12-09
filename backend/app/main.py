"""The FastAPI app: routers under /api, errors in one shape, and start-up."""

import os
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException as StarletteHTTPException

from . import db
from .routers import activities, contacts, dashboard, deals, organizations, pipeline, search
from .schemas import AppError

# Messages for a value that's out of range, by field and Pydantic error type.
RANGE_MESSAGES = {
    ("value", "less_than_equal"): "Enter a value up to 1,000,000,000",
}

HTTP_CODES = {404: "not_found", 405: "method_not_allowed"}

FIELD_MESSAGES = {
    "name": "Enter a name",
    "stage": "Choose a stage",
    "value": "Enter a value of 0 or more",
    "probability": "Enter a whole number from 0 to 100",
    "status": "Choose lead, qualified or customer",
    "kind": "Choose note, call or email",
    "description": "Enter a description",
    "occurred_at": "Enter when it happened",
    "close_date": "Enter a date",
    "follow_up_date": "Enter a date",
}


@asynccontextmanager
async def lifespan(_app: FastAPI):
    from . import seed

    if os.environ.get("ACCOUNTABLE_FRESH_DB") == "1":
        seed.reset()
    else:
        db.run_migrations()
        if os.environ.get("ACCOUNTABLE_SEED_ON_START", "1") != "0":
            seed.load_if_empty()
    yield
    db.dispose_engines()


app = FastAPI(title="Accountable", lifespan=lifespan)


@app.exception_handler(AppError)
async def app_error(_request: Request, exc: AppError) -> JSONResponse:
    return JSONResponse(exc.body(), status_code=exc.status)


@app.exception_handler(StarletteHTTPException)
async def http_error(_request: Request, exc: StarletteHTTPException) -> JSONResponse:
    """Unknown paths and methods use the same error shape as everything else (spec §4.2)."""
    code = HTTP_CODES.get(exc.status_code, "http_error")
    message = exc.detail if isinstance(exc.detail, str) else "Request failed"
    return JSONResponse(
        AppError(exc.status_code, code, message).body(), status_code=exc.status_code, headers=exc.headers
    )


@app.exception_handler(RequestValidationError)
async def validation_error(_request: Request, exc: RequestValidationError) -> JSONResponse:
    fields: dict[str, str] = {}
    for err in exc.errors():
        loc = [str(p) for p in err["loc"] if p not in ("body", "query", "path")]
        field = loc[0] if loc else "body"
        if field in fields:
            continue
        message = err.get("msg", "Invalid value")
        if (field, err.get("type")) in RANGE_MESSAGES:
            message = RANGE_MESSAGES[(field, err["type"])]
        elif message.startswith("Value error, "):
            message = message.removeprefix("Value error, ")
        elif field in FIELD_MESSAGES:
            message = FIELD_MESSAGES[field]
        fields[field] = message
    body = AppError(422, "validation", "Some fields need attention", fields).body()
    return JSONResponse(body, status_code=422)


for module in (organizations, contacts, deals, activities, pipeline, dashboard, search):
    app.include_router(module.router, prefix="/api")


@app.get("/api/health")
def health() -> dict:
    return {"status": "ok"}


if os.environ.get("ACCOUNTABLE_E2E") == "1":

    @app.post("/api/_test/reset")
    def reset_for_tests() -> dict:
        """End-to-end tests only: put the sample data back."""
        from . import seed

        seed.reset()
        return {"status": "reset"}
