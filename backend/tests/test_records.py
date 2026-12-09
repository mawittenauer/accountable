"""R1–R6: required fields, loose checks and defaults."""

import pytest


def fields(r) -> dict:
    assert r.status_code == 422, r.text
    return r.json()["error"]["fields"]


def test_each_record_with_only_required_fields(make):
    org = make.org("Acme Ltd")
    assert org["name"] == "Acme Ltd" and org["website"] is None

    contact = make.contact("Ada")
    assert contact["status"] == "lead"  # R2: a lead by default
    assert contact["organization_id"] is None

    deal = make.deal("Fleet renewal", stage="proposal", value=12500)
    assert deal["value"] == 12500 and deal["organization_id"] is None and deal["contact_id"] is None

    activity = make.activity(contact_id=contact["id"])
    assert activity["kind"] == "call" and activity["done"] is False


@pytest.mark.parametrize("path", ["/api/organizations", "/api/contacts"])
@pytest.mark.parametrize("name", [None, "", "   "])
def test_name_is_required(client, path, name):
    body = {} if name is None else {"name": name}
    assert fields(client.post(path, json=body)) == {"name": "Enter a name"}


def test_names_are_trimmed(make):
    assert make.org("  Acme  ")["name"] == "Acme"


def test_deal_needs_name_stage_and_value(client):
    f = fields(client.post("/api/deals", json={}))
    assert set(f) == {"name", "stage", "value"}
    assert f["stage"] == "Choose a stage"
    f = fields(client.post("/api/deals", json={"name": "x", "stage": "new", "value": -5}))
    assert f == {"value": "Enter a value of 0 or more"}
    f = fields(client.post("/api/deals", json={"name": "x", "stage": "new", "value": 2_000_000_000}))
    assert f == {"value": "Enter a value up to 1,000,000,000"}
    f = fields(client.post("/api/deals", json={"name": "x", "stage": "nope", "value": 5}))
    assert "stage" in f


def test_blank_name_refused_on_edit(client, make):
    org = make.org()
    assert fields(client.patch(f"/api/organizations/{org['id']}", json={"name": " "})) == {"name": "Enter a name"}
    assert fields(client.patch(f"/api/organizations/{org['id']}", json={"name": None})) == {"name": "Enter a name"}


@pytest.mark.parametrize(
    "email,ok", [("ada@example.com", True), ("a@b.co", True), ("nope", False), ("a@b", False), ("", True)]
)
def test_email_checked_loosely(client, email, ok):
    r = client.post("/api/contacts", json={"name": "Ada", "email": email})
    if ok:
        assert r.status_code == 201
    else:
        assert "email" in fields(r)


@pytest.mark.parametrize(
    "website,ok",
    [
        ("example.com", True),
        ("https://www.example.co.uk/about", True),
        ("http://x.io", True),
        ("not a site", False),
        ("localhost", False),
    ],
)
def test_website_checked_loosely(client, website, ok):
    r = client.post("/api/organizations", json={"name": "Acme", "website": website})
    if ok:
        assert r.status_code == 201
    else:
        assert "website" in fields(r)


def test_contact_status_can_be_chosen(make):
    assert make.contact(status="customer")["status"] == "customer"


def test_activity_needs_contact_or_deal(client):
    f = fields(
        client.post("/api/activities", json={"kind": "note", "description": "x", "occurred_at": "2026-12-01T10:00:00"})
    )
    assert f["contact_id"] == "Choose a contact or a deal"


def test_activity_needs_type_description_and_time(client, make):
    c = make.contact()
    f = fields(client.post("/api/activities", json={"contact_id": c["id"]}))
    assert set(f) == {"kind", "description", "occurred_at"}
    f = fields(
        client.post(
            "/api/activities",
            json={
                "contact_id": c["id"],
                "kind": "stage_change",
                "description": "x",
                "occurred_at": "2026-12-01T10:00:00",
            },
        )
    )
    assert "kind" in f  # system kinds can't be made by hand


def test_links_must_exist(client):
    f = fields(client.post("/api/contacts", json={"name": "Ada", "organization_id": 999}))
    assert f == {"organization_id": "That organization doesn't exist"}


def test_errors_share_one_shape(client):
    r = client.get("/api/deals/999")
    assert r.status_code == 404
    assert r.json() == {"error": {"code": "not_found", "message": "Deal not found"}}
    # Unknown paths and methods too, not FastAPI's own {"detail": ...}.
    r = client.get("/api/nowhere")
    assert r.status_code == 404
    assert r.json() == {"error": {"code": "not_found", "message": "Not Found"}}
    r = client.put("/api/deals")
    assert r.status_code == 405
    assert r.json()["error"]["code"] == "method_not_allowed"


def test_edit_saves_and_reads_back(client, make):
    org = make.org()
    r = client.patch(f"/api/organizations/{org['id']}", json={"industry": "Retail", "website": "acme.com"})
    assert r.status_code == 200
    got = client.get(f"/api/organizations/{org['id']}").json()
    assert got["industry"] == "Retail" and got["website"] == "acme.com" and got["name"] == "Acme Ltd"
