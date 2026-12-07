"""Request models and the shared error shape.

Responses are plain dicts built in the repos and services; FastAPI turns them into JSON.
"""

import re
from datetime import date, datetime
from typing import Annotated, Literal

from pydantic import AfterValidator, BaseModel, BeforeValidator, ConfigDict, Field

# ----- Errors ---------------------------------------------------------------


class AppError(Exception):
    """Any error the API returns: {error: {code, message, fields?}}."""

    def __init__(
        self, status: int, code: str, message: str, fields: dict[str, str] | None = None
    ) -> None:
        super().__init__(message)
        self.status = status
        self.code = code
        self.message = message
        self.fields = fields

    def body(self) -> dict:
        error: dict = {"code": self.code, "message": self.message}
        if self.fields:
            error["fields"] = self.fields
        return {"error": error}


def not_found(kind: str) -> AppError:
    return AppError(404, "not_found", f"{kind} not found")


# ----- Field types ------------------------------------------------------------

EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
WEBSITE_RE = re.compile(r"^(https?://)?[^\s/.]+(\.[^\s/.]+)+(/\S*)?$", re.IGNORECASE)


def _blank_to_none(value):
    if isinstance(value, str):
        value = value.strip()
        return value or None
    return value


def _required_name(value):
    if value is None:
        return value
    if not isinstance(value, str):
        return value
    return value.strip()


def _not_blank(value: str) -> str:
    if not value:
        raise ValueError("Enter a name")
    return value


def _email(value: str | None) -> str | None:
    if value is not None and not EMAIL_RE.match(value):
        raise ValueError("Enter an email address like name@example.com")
    return value


def _website(value: str | None) -> str | None:
    if value is not None and not WEBSITE_RE.match(value):
        raise ValueError("Enter a web address like example.com")
    return value


def _not_blank_text(value: str) -> str:
    if not value:
        raise ValueError("Enter a description")
    return value


Name = Annotated[str, BeforeValidator(_required_name), AfterValidator(_not_blank), Field(max_length=200)]
OptionalText = Annotated[str | None, BeforeValidator(_blank_to_none)]
Email = Annotated[str | None, BeforeValidator(_blank_to_none), AfterValidator(_email)]
Website = Annotated[str | None, BeforeValidator(_blank_to_none), AfterValidator(_website)]
Description = Annotated[str, BeforeValidator(_required_name), AfterValidator(_not_blank_text)]
OptionalId = Annotated[int | None, BeforeValidator(_blank_to_none)]
OptionalDate = Annotated[date | None, BeforeValidator(_blank_to_none)]

Stage = Literal["new", "qualified", "proposal", "negotiation", "won", "lost"]
Status = Literal["lead", "qualified", "customer"]
Kind = Literal["note", "call", "email"]


class _In(BaseModel):
    model_config = ConfigDict(extra="forbid")


# ----- Records ----------------------------------------------------------------


class OrganizationIn(_In):
    name: Name
    website: Website = None
    industry: OptionalText = None
    notes: OptionalText = None


class OrganizationPatch(_In):
    name: Name | None = None
    website: Website = None
    industry: OptionalText = None
    notes: OptionalText = None


class ContactIn(_In):
    name: Name
    email: Email = None
    phone: OptionalText = None
    job_title: OptionalText = None
    organization_id: OptionalId = None
    status: Status = "lead"


class ContactPatch(_In):
    name: Name | None = None
    email: Email = None
    phone: OptionalText = None
    job_title: OptionalText = None
    organization_id: OptionalId = None
    status: Status | None = None


Value = Annotated[float, Field(ge=0, le=1_000_000_000)]
Probability = Annotated[int, Field(ge=0, le=100)]


class DealIn(_In):
    name: Name
    stage: Stage
    value: Value
    organization_id: OptionalId = None
    contact_id: OptionalId = None
    probability: Annotated[Probability | None, BeforeValidator(_blank_to_none)] = None
    close_date: OptionalDate = None


class DealPatch(_In):
    name: Name | None = None
    stage: Stage | None = None
    value: Value | None = None
    organization_id: OptionalId = None
    contact_id: OptionalId = None
    probability: Annotated[Probability | None, BeforeValidator(_blank_to_none)] = None
    close_date: OptionalDate = None


class MoveIn(_In):
    stage: Stage
    before_id: int | None = None  # the card that will sit above this one
    after_id: int | None = None  # the card that will sit below this one


class ActivityIn(_In):
    kind: Kind
    description: Description
    occurred_at: datetime
    contact_id: OptionalId = None
    deal_id: OptionalId = None
    follow_up_date: OptionalDate = None
    done: bool = False


class ActivityPatch(_In):
    kind: Kind | None = None
    description: Description | None = None
    occurred_at: datetime | None = None
    contact_id: OptionalId = None
    deal_id: OptionalId = None
    follow_up_date: OptionalDate = None
    done: bool | None = None


class DoneIn(_In):
    done: bool = True


# Fields that must not be set to null in a PATCH, with the message to show.
NOT_NULL_ON_PATCH = {
    "name": "Enter a name",
    "stage": "Choose a stage",
    "value": "Enter a value",
    "status": "Choose a status",
    "kind": "Choose a type",
    "description": "Enter a description",
    "occurred_at": "Enter when it happened",
    "done": "Choose done or not done",
}


def patch_values(model: BaseModel) -> dict:
    """The fields sent in a PATCH, refusing null where a value is required."""
    values = model.model_dump(include=model.model_fields_set)
    fields = {k: NOT_NULL_ON_PATCH[k] for k, v in values.items() if v is None and k in NOT_NULL_ON_PATCH}
    if fields:
        raise AppError(422, "validation", "Some fields need attention", fields)
    return values
