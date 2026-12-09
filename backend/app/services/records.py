"""Creating and updating records: required fields, links and the default probability (B1, B2)."""

from sqlalchemy.engine import Connection

from ..context import Context
from ..repos import activities as activity_repo
from ..repos import contacts as contact_repo
from ..repos import deals as deal_repo
from ..repos import organizations as org_repo
from ..repos.common import found
from ..schemas import (
    ActivityIn,
    ActivityPatch,
    AppError,
    ContactIn,
    ContactPatch,
    DealIn,
    DealPatch,
    OrganizationIn,
    OrganizationPatch,
    not_found,
    patch_values,
)
from ..stages import PROBABILITY, SYSTEM_KINDS
from . import deals as deal_service


def _check_links(conn: Connection, values: dict) -> None:
    """Refuse links to records that don't exist, with a message for the field."""
    checks = {
        "organization_id": (org_repo.exists, "That organization doesn't exist"),
        "contact_id": (contact_repo.exists, "That contact doesn't exist"),
        "deal_id": (deal_repo.exists, "That deal doesn't exist"),
    }
    fields = {
        key: message
        for key, (exists, message) in checks.items()
        if values.get(key) is not None and not exists(conn, values[key])
    }
    if fields:
        raise AppError(422, "validation", "Some fields need attention", fields)


def _stamped(ctx: Context, values: dict, new: bool) -> dict:
    now = ctx.now()
    return {**values, "updated_at": now, **({"created_at": now} if new else {})}


# ----- Organizations ----------------------------------------------------------


def create_organization(conn: Connection, ctx: Context, data: OrganizationIn) -> dict:
    id = org_repo.insert(conn, _stamped(ctx, data.model_dump(), new=True))
    return found(org_repo.get(conn, id))


def update_organization(conn: Connection, ctx: Context, id: int, data: OrganizationPatch) -> dict:
    if not org_repo.exists(conn, id):
        raise not_found("Organization")
    values = patch_values(data)
    if values:
        org_repo.update(conn, id, _stamped(ctx, values, new=False))
    return found(org_repo.get(conn, id))


# ----- Contacts ---------------------------------------------------------------


def create_contact(conn: Connection, ctx: Context, data: ContactIn) -> dict:
    values = data.model_dump()
    _check_links(conn, values)
    id = contact_repo.insert(conn, _stamped(ctx, values, new=True))
    return found(contact_repo.get(conn, id))


def update_contact(conn: Connection, ctx: Context, id: int, data: ContactPatch) -> dict:
    if not contact_repo.exists(conn, id):
        raise not_found("Contact")
    values = patch_values(data)
    _check_links(conn, values)
    if values:
        contact_repo.update(conn, id, _stamped(ctx, values, new=False))
    return found(contact_repo.get(conn, id))


# ----- Deals --------------------------------------------------------------------


def create_deal(conn: Connection, ctx: Context, data: DealIn) -> dict:
    values = data.model_dump()
    _check_links(conn, values)
    value = values.pop("value")
    values["value_cents"] = round(value * 100)
    if values["probability"] is None:
        values["probability"] = PROBABILITY[values["stage"]]  # B1
    if values["stage"] in ("won", "lost") and values["close_date"] is None:
        values["close_date"] = ctx.today()
    values["position"] = deal_service.top_position(conn, values["stage"])  # B14: new deals go on top
    id = deal_repo.insert(conn, _stamped(ctx, values, new=True))
    if values["stage"] == "won" and values["contact_id"]:
        deal_service.make_customer(conn, ctx, values["contact_id"], id)
    return found(deal_repo.get(conn, id, ctx.today()))


def update_deal(conn: Connection, ctx: Context, id: int, data: DealPatch) -> dict:
    deal = deal_repo.get_raw(conn, id)
    if deal is None:
        raise not_found("Deal")
    values = patch_values(data)
    _check_links(conn, values)
    if "value" in values:
        values["value_cents"] = round(values.pop("value") * 100)
    new_stage = values.pop("stage", deal["stage"])
    if new_stage != deal["stage"]:
        # B2: the stage's usual probability, unless a new one was typed in the same edit.
        typed = values.pop("probability", deal["probability"])
        keep_typed = typed != deal["probability"]
        if values:
            deal_repo.update(conn, id, _stamped(ctx, values, new=False))
        deal_service.change_stage(conn, ctx, id, new_stage, position=deal_service.top_position(conn, new_stage))
        if keep_typed:
            deal_repo.update(conn, id, {"probability": typed})
    elif values:
        deal_repo.update(conn, id, _stamped(ctx, values, new=False))
    return found(deal_repo.get(conn, id, ctx.today()))


# ----- Activities -----------------------------------------------------------------


def _need_link(values: dict) -> None:
    if values.get("contact_id") is None and values.get("deal_id") is None:
        message = "Choose a contact or a deal"
        raise AppError(422, "validation", message, {"contact_id": message, "deal_id": message})


def create_activity(conn: Connection, ctx: Context, data: ActivityIn) -> dict:
    values = data.model_dump()
    _need_link(values)
    _check_links(conn, values)
    if values["deal_id"] is not None and values["contact_id"] is None:
        deal = found(deal_repo.get_raw(conn, values["deal_id"]))
        values["contact_id"] = deal["contact_id"]  # B7: link the deal's main contact
    values["occurred_at"] = _naive_utc(values["occurred_at"])
    id = activity_repo.insert(conn, _stamped(ctx, values, new=True))
    return found(activity_repo.get(conn, id))


def _system_guard(activity: dict | None) -> dict:
    if activity is None:
        raise not_found("Activity")
    if activity["kind"] in SYSTEM_KINDS:
        raise AppError(409, "system_entry", "Entries made by Accountable can't be changed or deleted")
    return activity


def update_activity(conn: Connection, ctx: Context, id: int, data: ActivityPatch) -> dict:
    activity = _system_guard(activity_repo.get(conn, id))
    values = patch_values(data)
    _need_link({**activity, **values})
    _check_links(conn, values)
    if "occurred_at" in values:
        values["occurred_at"] = _naive_utc(values["occurred_at"])
    if values:
        activity_repo.update(conn, id, _stamped(ctx, values, new=False))
    return found(activity_repo.get(conn, id))


def set_done(conn: Connection, ctx: Context, id: int, done: bool) -> dict:
    _system_guard(activity_repo.get(conn, id))
    activity_repo.update(conn, id, _stamped(ctx, {"done": done}, new=False))
    return found(activity_repo.get(conn, id))


def delete_activity(conn: Connection, id: int) -> None:
    _system_guard(activity_repo.get(conn, id))
    activity_repo.delete(conn, id)


def _naive_utc(value):
    from datetime import UTC

    if value.tzinfo is not None:
        value = value.astimezone(UTC).replace(tzinfo=None)
    return value.replace(microsecond=0)
