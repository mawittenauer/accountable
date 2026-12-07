"""B8: timelines, newest first, without duplicates, paged by cursor."""


def descriptions(client, kind, id, before=None):
    url = f"/api/{kind}/{id}/timeline" + (f"?before={before}" if before else "")
    return [e["description"] for e in client.get(url).json()["items"]]


def test_newest_first(client, make):
    ada = make.contact()
    make.activity("old", contact_id=ada["id"], occurred_at="2026-11-01T09:00:00")
    make.activity("newest", contact_id=ada["id"], occurred_at="2026-12-05T09:00:00")
    make.activity("middle", contact_id=ada["id"], occurred_at="2026-11-20T09:00:00")
    assert descriptions(client, "contacts", ada["id"]) == ["newest", "middle", "old"]


def test_contact_timeline_includes_deal_activities(client, make):
    ada = make.contact()
    deal = make.deal(contact_id=ada["id"])
    make.activity("on the deal", deal_id=deal["id"], occurred_at="2026-12-02T09:00:00")
    make.activity("on Ada", contact_id=ada["id"], occurred_at="2026-12-01T09:00:00")
    assert descriptions(client, "contacts", ada["id"]) == ["on the deal", "on Ada"]
    assert descriptions(client, "deals", deal["id"]) == ["on the deal"]


def test_organization_timeline_combines_without_duplicates(client, make):
    org = make.org()
    ada = make.contact("Ada", organization_id=org["id"])
    deal = make.deal(organization_id=org["id"], contact_id=ada["id"])
    stray = make.contact("Stray")
    make.activity("on both", deal_id=deal["id"], occurred_at="2026-12-03T09:00:00")
    make.activity("on Ada", contact_id=ada["id"], occurred_at="2026-12-02T09:00:00")
    make.activity("deal only", deal_id=deal["id"], contact_id=stray["id"], occurred_at="2026-12-01T09:00:00")
    make.activity("stray", contact_id=stray["id"], occurred_at="2026-12-04T09:00:00")
    assert descriptions(client, "organizations", org["id"]) == ["on both", "on Ada", "deal only"]


def test_cursor_paging_is_stable(client, make):
    ada = make.contact()
    for i in range(120):  # many share a time, so the id breaks ties
        make.activity(f"a{i}", contact_id=ada["id"], occurred_at=f"2026-11-{1 + i % 28:02d}T09:00:00")
    seen, before = [], None
    while True:
        page = client.get(f"/api/contacts/{ada['id']}/timeline" + (f"?before={before}" if before else "")).json()
        seen += page["items"]
        assert len(page["items"]) <= 50
        before = page["next_cursor"]
        if before is None:
            break
    assert len(seen) == 120 and len({e["id"] for e in seen}) == 120
    keys = [(e["occurred_at"], e["id"]) for e in seen]
    assert keys == sorted(keys, reverse=True)


def test_bad_cursor(client, make):
    ada = make.contact()
    assert client.get(f"/api/contacts/{ada['id']}/timeline?before=nonsense").status_code == 422
