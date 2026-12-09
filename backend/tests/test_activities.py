"""B7, R5: activity links, system entries and Mark done."""


def test_activity_on_a_deal_links_its_main_contact(make):
    ada = make.contact("Ada")
    deal = make.deal(contact_id=ada["id"])
    activity = make.activity(deal_id=deal["id"])
    assert activity["contact_id"] == ada["id"] and activity["deal_id"] == deal["id"]
    assert activity["contact_name"] == "Ada" and activity["deal_name"] == deal["name"]


def test_activity_on_a_deal_without_contact(make):
    deal = make.deal()
    assert make.activity(deal_id=deal["id"])["contact_id"] is None


def test_contact_activity_links_a_deal_only_if_chosen(make):
    ada = make.contact("Ada")
    make.deal(contact_id=ada["id"])
    assert make.activity(contact_id=ada["id"])["deal_id"] is None


def test_later_contact_change_leaves_old_activities(client, make):
    ada, bob = make.contact("Ada"), make.contact("Bob")
    deal = make.deal(contact_id=ada["id"])
    first = make.activity(deal_id=deal["id"])
    client.patch(f"/api/deals/{deal['id']}", json={"contact_id": bob["id"]})
    assert client.get(f"/api/activities/{first['id']}").json()["contact_id"] == ada["id"]


def test_system_entries_cannot_be_changed(client, make):
    deal = make.deal()
    client.post(f"/api/deals/{deal['id']}/move", json={"stage": "proposal"})
    entry = client.get(f"/api/deals/{deal['id']}/timeline").json()["items"][0]
    assert entry["kind"] == "stage_change"
    for r in (
        client.patch(f"/api/activities/{entry['id']}", json={"description": "x"}),
        client.delete(f"/api/activities/{entry['id']}"),
        client.patch(f"/api/activities/{entry['id']}/done", json={"done": True}),
    ):
        assert r.status_code == 409
        assert r.json()["error"]["code"] == "system_entry"


def test_edit_and_delete(client, make):
    ada = make.contact()
    a = make.activity(contact_id=ada["id"])
    r = client.patch(
        f"/api/activities/{a['id']}",
        json={"description": "Emailed instead", "kind": "email", "follow_up_date": "2026-12-10"},
    )
    assert r.status_code == 200
    assert r.json()["kind"] == "email" and r.json()["follow_up_date"] == "2026-12-10"
    assert client.delete(f"/api/activities/{a['id']}").status_code == 204
    assert client.get(f"/api/activities/{a['id']}").status_code == 404


def test_cannot_unlink_both(client, make):
    ada = make.contact()
    a = make.activity(contact_id=ada["id"])
    r = client.patch(f"/api/activities/{a['id']}", json={"contact_id": None})
    assert r.status_code == 422


def test_mark_done(client, make):
    ada = make.contact()
    a = make.activity(contact_id=ada["id"], follow_up_date="2026-12-09")
    assert client.patch(f"/api/activities/{a['id']}/done", json={"done": True}).json()["done"] is True
    assert client.patch(f"/api/activities/{a['id']}/done", json={"done": False}).json()["done"] is False


def test_time_zones_are_stored_as_utc(make):
    ada = make.contact()
    a = make.activity(contact_id=ada["id"], occurred_at="2026-12-01T10:00:00+02:00")
    assert a["occurred_at"] == "2026-12-01T08:00:00"
