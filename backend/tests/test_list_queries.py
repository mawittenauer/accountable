"""Search, sort, paging and filters on every table."""

import pytest


def names(r) -> list[str]:
    assert r.status_code == 200, r.text
    return [i["name"] for i in r.json()["items"]]


def test_search_is_case_insensitive_and_partial(client, make):
    for n in ["Northwind Traders", "Contoso", "northern lights"]:
        make.org(n)
    assert sorted(names(client.get("/api/organizations?q=NORTH"))) == ["Northwind Traders", "northern lights"]
    assert names(client.get("/api/organizations?q=toso")) == ["Contoso"]
    assert names(client.get("/api/organizations?q=%25")) == []  # wildcards are literal


SORTABLE = {
    "organizations": ["name", "industry", "website", "contact_count", "deal_count", "created_at", "updated_at"],
    "contacts": [
        "name",
        "email",
        "phone",
        "job_title",
        "organization",
        "status",
        "deal_count",
        "created_at",
        "updated_at",
    ],
    "deals": [
        "name",
        "organization",
        "contact",
        "stage",
        "value",
        "probability",
        "close_date",
        "created_at",
        "updated_at",
    ],
}


@pytest.fixture
def mixed(make):
    a = make.org("Alpha", industry="Retail", website="alpha.com")
    b = make.org("beta", industry="Finance", website="beta.io")
    ca = make.contact("Zed", email="z@x.com", phone="3", job_title="CEO", organization_id=a["id"], status="customer")
    cb = make.contact("amy", email="a@x.com", phone="1", job_title="Buyer", organization_id=b["id"])
    make.deal("Deal Z", stage="won", value=5, organization_id=a["id"], contact_id=ca["id"], close_date="2026-01-01")
    make.deal("deal a", stage="new", value=500, organization_id=b["id"], contact_id=cb["id"], close_date="2026-12-31")
    make.deal("Deal M", stage="proposal", value=50, contact_id=cb["id"], close_date="2026-06-01")


@pytest.mark.parametrize("table", SORTABLE)
def test_every_sortable_column_sorts_both_ways(client, mixed, table):
    for column in SORTABLE[table]:
        up = [i["id"] for i in client.get(f"/api/{table}?sort={column}&dir=asc").json()["items"]]
        down = [i["id"] for i in client.get(f"/api/{table}?sort={column}&dir=desc").json()["items"]]
        assert len(up) == len(down) > 1
        assert sorted(up) == sorted(down)


def test_sorts_are_right(client, mixed):
    assert names(client.get("/api/organizations?sort=name")) == ["Alpha", "beta"]
    assert names(client.get("/api/contacts?sort=name&dir=desc")) == ["Zed", "amy"]
    assert names(client.get("/api/deals?sort=value")) == ["Deal Z", "Deal M", "deal a"]
    assert names(client.get("/api/deals?sort=stage")) == ["deal a", "Deal M", "Deal Z"]
    assert names(client.get("/api/deals?sort=close_date&dir=desc")) == ["deal a", "Deal M", "Deal Z"]
    assert names(client.get("/api/contacts?sort=organization&dir=desc")) == ["amy", "Zed"]
    assert names(client.get("/api/contacts?sort=deal_count&dir=desc")) == ["amy", "Zed"]


def test_unknown_sort_is_refused(client):
    r = client.get("/api/organizations?sort=password")
    assert r.status_code == 422 and "sort" in r.json()["error"]["fields"]


def test_paging_totals(client, make):
    for i in range(7):
        make.org(f"Org {i}")
    r = client.get("/api/organizations?page=1&page_size=3").json()
    assert r["total"] == 7 and len(r["items"]) == 3
    r = client.get("/api/organizations?page=3&page_size=3").json()
    assert r["total"] == 7 and [i["name"] for i in r["items"]] == ["Org 6"]
    r = client.get("/api/organizations?page=2&page_size=3&q=org 1").json()
    assert r["total"] == 1 and r["items"] == []


def test_contact_status_filter_with_search(client, make):
    make.contact("Ann Lead", status="lead")
    make.contact("Ann Customer", status="customer")
    make.contact("Bob Customer", status="customer")
    assert len(names(client.get("/api/contacts?status=customer"))) == 2
    assert names(client.get("/api/contacts?status=customer&q=ann")) == ["Ann Customer"]
    assert names(client.get("/api/contacts?status=qualified")) == []


def test_late_returns_only_open_deals_past_close(client, make):
    make.deal("Late open", stage="proposal", close_date="2026-12-06")
    make.deal("Due today", stage="proposal", close_date="2026-12-07")
    make.deal("Future", stage="new", close_date="2027-01-01")
    make.deal("No date", stage="new")
    make.deal("Old win", stage="won", close_date="2026-01-01")
    make.deal("Old loss", stage="lost", close_date="2026-01-01")
    late = client.get("/api/deals?late=true").json()["items"]
    assert [d["name"] for d in late] == ["Late open"]
    assert late[0]["is_late"] is True
    flags = {d["name"]: d["is_late"] for d in client.get("/api/deals").json()["items"]}
    assert flags == {
        "Late open": True,
        "Due today": False,
        "Future": False,
        "No date": False,
        "Old win": False,
        "Old loss": False,
    }


def test_lists_include_related_names_and_counts(client, mixed):
    org = next(o for o in client.get("/api/organizations").json()["items"] if o["name"] == "beta")
    assert org["contact_count"] == 1 and org["deal_count"] == 1
    amy = next(c for c in client.get("/api/contacts").json()["items"] if c["name"] == "amy")
    assert amy["organization_name"] == "beta" and amy["deal_count"] == 2
