"""What a delete will affect, and the delete itself (B10–B13).

The impact and the delete share the same queries, so the counts always match."""

import sqlalchemy as sa
from sqlalchemy.engine import Connection

from ..repos import contacts as contact_repo
from ..repos import deals as deal_repo
from ..repos import organizations as org_repo
from ..schemas import not_found
from ..stages import ACTIVITY_KINDS
from ..tables import activities, contacts, deals, organizations


def _count(conn: Connection, table: sa.Table, *where) -> int:
    return conn.execute(sa.select(sa.func.count()).select_from(table).where(*where)).scalar_one()


def _plural(n: int, one: str, many: str | None = None) -> str:
    return f"{n} {one if n == 1 else (many or one + 's')}"


# ----- Organizations (B10) ----------------------------------------------------------


def organization_impact(conn: Connection, id: int) -> dict:
    org = org_repo.get(conn, id)
    if org is None:
        raise not_found("Organization")
    n_contacts = _count(conn, contacts, contacts.c.organization_id == id)
    n_deals = _count(conn, deals, deals.c.organization_id == id)
    if n_contacts or n_deals:
        parts = [p for p in (n_contacts and _plural(n_contacts, "contact"), n_deals and _plural(n_deals, "deal")) if p]
        its = " and ".join(parts)
        summary = f"Its {its} will be kept without an organization."
    else:
        summary = "It has no contacts or deals."
    return {
        "name": org["name"],
        "counts": {"contacts_unlinked": n_contacts, "deals_unlinked": n_deals},
        "summary": summary,
    }


def delete_organization(conn: Connection, id: int) -> dict:
    impact = organization_impact(conn, id)
    conn.execute(sa.update(contacts).where(contacts.c.organization_id == id).values(organization_id=None))
    conn.execute(sa.update(deals).where(deals.c.organization_id == id).values(organization_id=None))
    conn.execute(sa.delete(organizations).where(organizations.c.id == id))
    return impact


# ----- Contacts (B11) ----------------------------------------------------------------


def contact_impact(conn: Connection, id: int) -> dict:
    contact = contact_repo.get(conn, id)
    if contact is None:
        raise not_found("Contact")
    theirs = activities.c.contact_id == id
    only_theirs, on_a_deal = activities.c.deal_id.is_(None), activities.c.deal_id.is_not(None)
    logged = activities.c.kind.in_(ACTIVITY_KINDS)
    n_deals = _count(conn, deals, deals.c.contact_id == id)
    n_deleted = _count(conn, activities, theirs, only_theirs, logged)
    n_system = _count(conn, activities, theirs, only_theirs, ~logged)  # "Became a customer"
    n_kept = _count(conn, activities, theirs, on_a_deal, logged)
    n_stage_kept = _count(conn, activities, theirs, on_a_deal, ~logged)  # stay on their deals
    parts = []
    if n_deals:
        parts.append(f"Their {_plural(n_deals, 'deal')} will be kept with no main contact.")
    if n_deleted:
        parts.append(f"{_plural(n_deleted, 'activity', 'activities')} linked only to them will be deleted.")
    if n_system:
        parts.append("Their “Became a customer” entry will go too.")
    if n_kept:
        parts.append(f"{_plural(n_kept, 'activity', 'activities')} also linked to a deal will be kept.")
    return {
        "name": contact["name"],
        "counts": {
            "deals_unlinked": n_deals,
            "activities_deleted": n_deleted,
            "system_entries_deleted": n_system,
            "activities_kept": n_kept,
            "stage_changes_kept": n_stage_kept,
        },
        "summary": " ".join(parts) or "Nothing else is linked to them.",
    }


def delete_contact(conn: Connection, id: int) -> dict:
    impact = contact_impact(conn, id)
    conn.execute(sa.update(deals).where(deals.c.contact_id == id).values(contact_id=None))
    conn.execute(sa.delete(activities).where(activities.c.contact_id == id, activities.c.deal_id.is_(None)))
    conn.execute(sa.update(activities).where(activities.c.contact_id == id).values(contact_id=None))
    conn.execute(sa.delete(contacts).where(contacts.c.id == id))
    return impact


# ----- Deals (B12) --------------------------------------------------------------------


def deal_impact(conn: Connection, id: int) -> dict:
    deal = deal_repo.get_raw(conn, id)
    if deal is None:
        raise not_found("Deal")
    n_activities = _count(
        conn, activities, activities.c.deal_id == id, activities.c.kind.in_(ACTIVITY_KINDS)
    )
    n_stage = _count(conn, activities, activities.c.deal_id == id, activities.c.kind == "stage_change")
    parts = []
    if n_activities:
        parts.append(f"{_plural(n_activities, 'activity', 'activities')} will be deleted with it.")
    if n_stage:
        parts.append(f"Its {_plural(n_stage, 'stage change')} will go too.")
    return {
        "name": deal["name"],
        "counts": {"activities_deleted": n_activities, "stage_changes_deleted": n_stage},
        "summary": " ".join(parts) or "It has no activities.",
    }


def delete_deal(conn: Connection, id: int) -> dict:
    impact = deal_impact(conn, id)
    conn.execute(sa.delete(activities).where(activities.c.deal_id == id))
    conn.execute(sa.delete(deals).where(deals.c.id == id))
    return impact
