"""B10–B13: what a delete does to linked records, and counts that match."""

import sqlalchemy as sa

from backend.app.tables import activities, contacts, deals


def impact(client, kind, id):
    r = client.get(f"/api/{kind}/{id}/delete-impact")
    assert r.status_code == 200, r.text
    return r.json()


def delete(client, kind, id):
    r = client.delete(f"/api/{kind}/{id}")
    assert r.status_code == 200, r.text
    assert client.get(f"/api/{kind}/{id}").status_code == 404
    return r.json()


def count(conn, table, *where):
    return conn.execute(sa.select(sa.func.count()).select_from(table).where(*where)).scalar_one()


def test_deleting_an_organization_keeps_contacts_and_deals(client, make, conn):
    org = make.org("Acme Ltd")
    other = make.org("Other")
    people = [make.contact(f"P{i}", organization_id=org["id"]) for i in range(4)]
    make.contact("Elsewhere", organization_id=other["id"])
    for i in range(2):
        make.deal(f"D{i}", organization_id=org["id"], contact_id=people[0]["id"])
    before = impact(client, "organizations", org["id"])
    assert before["counts"] == {"contacts_unlinked": 4, "deals_unlinked": 2}
    assert before["summary"] == "Its 4 contacts and 2 deals will be kept without an organization."

    delete(client, "organizations", org["id"])
    assert count(conn, contacts) == 5 and count(conn, deals) == 2
    assert count(conn, contacts, contacts.c.organization_id.is_(None)) == 4
    assert count(conn, deals, deals.c.organization_id.is_(None)) == 2


def test_organization_with_nothing_linked(client, make):
    org = make.org()
    assert impact(client, "organizations", org["id"])["summary"] == "It has no contacts or deals."


def test_deleting_a_contact(client, make, conn):
    ada = make.contact("Ada")
    bob = make.contact("Bob")
    deal = make.deal(contact_id=ada["id"])
    other_deal = make.deal("Other", contact_id=ada["id"])
    make.activity("only Ada", contact_id=ada["id"])
    make.activity("only Ada 2", contact_id=ada["id"])
    make.activity("on the deal", deal_id=deal["id"])  # links Ada too (B7)
    make.activity("Bob's", contact_id=bob["id"])
    client.post(f"/api/deals/{other_deal['id']}/move", json={"stage": "won"})  # Became a customer: Ada only

    expected = impact(client, "contacts", ada["id"])
    assert expected["counts"] == {
        "deals_unlinked": 2,
        "activities_deleted": 2,
        "system_entries_deleted": 1,
        "activities_kept": 1,
        "stage_changes_kept": 1,
    }
    assert expected["summary"] == (
        "Their 2 deals will be kept with no main contact. 2 activities linked only to them will be deleted. "
        "Their “Became a customer” entry will go too. 1 activity also linked to a deal will be kept."
    )

    total_before = count(conn, activities)
    delete(client, "contacts", ada["id"])
    assert count(conn, deals) == 2 and count(conn, deals, deals.c.contact_id.is_(None)) == 2
    deleted = expected["counts"]["activities_deleted"] + expected["counts"]["system_entries_deleted"]
    assert count(conn, activities) == total_before - deleted
    kept = [e["description"] for e in client.get(f"/api/deals/{deal['id']}/timeline").json()["items"]]
    assert kept == ["on the deal"]
    unlinked = count(conn, activities, activities.c.contact_id.is_(None), activities.c.deal_id.is_not(None))
    assert unlinked == expected["counts"]["activities_kept"] + expected["counts"]["stage_changes_kept"]
    assert count(conn, activities, activities.c.contact_id == bob["id"]) == 1


def test_deleting_a_deal_deletes_its_activities_and_stage_entries(client, make, conn):
    ada = make.contact("Ada")
    deal = make.deal(contact_id=ada["id"])
    keep = make.deal("Keep")
    make.activity("call", deal_id=deal["id"])
    make.activity("note", kind="note", deal_id=deal["id"], contact_id=ada["id"])
    make.activity("other", deal_id=keep["id"])
    make.activity("Ada only", contact_id=ada["id"])
    client.post(f"/api/deals/{deal['id']}/move", json={"stage": "proposal"})

    expected = impact(client, "deals", deal["id"])
    assert expected["counts"] == {"activities_deleted": 2, "stage_changes_deleted": 1}
    assert expected["summary"] == "2 activities will be deleted with it. Its 1 stage change will go too."

    delete(client, "deals", deal["id"])
    assert count(conn, activities, activities.c.deal_id == deal["id"]) == 0
    assert count(conn, activities) == 2
    ada_timeline = [e["description"] for e in client.get(f"/api/contacts/{ada['id']}/timeline").json()["items"]]
    assert ada_timeline == ["Ada only"]


def test_missing_record_impact_is_404(client):
    assert client.get("/api/contacts/42/delete-impact").status_code == 404
    assert client.delete("/api/deals/42").status_code == 404
