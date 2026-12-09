"""Spec §4.7: the sample data."""

import itertools
from collections import Counter
from datetime import timedelta

import pytest

from backend.app import seed
from backend.app.stages import OPEN_STAGES, STAGES
from backend.tests.conftest import TODAY


@pytest.fixture(scope="module")
def data():
    return seed.generate(TODAY)


def test_always_the_same(data):
    assert seed.generate(TODAY) == data


def test_sizes(data):
    assert len(data["organizations"]) == 20
    assert len(data["contacts"]) == 80
    assert len(data["deals"]) == 60
    user = [a for a in data["activities"] if a["kind"] in ("note", "call", "email")]
    assert 280 <= len(user) <= 300
    industries = {o["industry"] for o in data["organizations"]}
    assert industries == set(seed.INDUSTRIES)
    assert sum(c["organization_id"] is None for c in data["contacts"]) == 6


def test_every_stage_and_status(data):
    assert set(Counter(d["stage"] for d in data["deals"])) == set(STAGES)
    statuses = Counter(c["status"] for c in data["contacts"])
    assert statuses == {"lead": 32, "qualified": 20, "customer": 28}
    stages = Counter(d["stage"] for d in data["deals"])
    assert stages["won"] == 20 and stages["lost"] == 15
    assert sum(stages[s] for s in OPEN_STAGES) == 25
    assert all(2000_00 <= d["value_cents"] <= 150000_00 for d in data["deals"])


def test_every_month_has_a_won_deal(data):
    months = set()
    for back in range(12):
        index = TODAY.year * 12 + TODAY.month - 1 - back
        months.add((index // 12, index % 12 + 1))
    won = {(d["close_date"].year, d["close_date"].month) for d in data["deals"] if d["stage"] == "won"}
    assert months <= won
    assert all(d["close_date"] <= TODAY for d in data["deals"] if d["stage"] in ("won", "lost"))


def test_late_deals_and_follow_ups(data):
    late = [d for d in data["deals"] if d["stage"] in OPEN_STAGES and d["close_date"] < TODAY]
    assert len(late) == 5
    open_follow_ups = [a for a in data["activities"] if a["follow_up_date"] and not a["done"]]
    overdue = [a for a in open_follow_ups if a["follow_up_date"] < TODAY]
    upcoming = [a for a in open_follow_ups if TODAY <= a["follow_up_date"] <= TODAY + timedelta(days=7)]
    assert len(overdue) == 8 and len(upcoming) == 10
    assert any(a["done"] for a in data["activities"] if a["follow_up_date"])


def test_nothing_happens_in_the_future(data):
    assert all(a["occurred_at"].date() <= TODAY for a in data["activities"])
    assert all(d["created_at"].date() <= TODAY for d in data["deals"])


@pytest.mark.parametrize("hour", [0, 9, 13, 23])
def test_nothing_is_dated_after_now(hour):
    """Sample entries never sort above what the user does next (SC5, SC6)."""
    from datetime import datetime, time

    now = datetime.combine(TODAY, time(hour, 30))
    data = seed.generate(TODAY, now=now)
    assert all(a["occurred_at"] < now for a in data["activities"])
    assert all(r["created_at"] < now for name in ("organizations", "contacts", "deals") for r in data[name])
    # Each deal's stage changes still come in the order the deal took them.
    for deal in data["deals"]:
        moves = [a for a in data["activities"] if a["kind"] == "stage_change" and a["deal_id"] == deal["id"]]
        moves.sort(key=lambda a: (a["occurred_at"], a["id"]))
        assert all(x["meta"]["to"] == y["meta"]["from"] for x, y in itertools.pairwise(moves))


def test_stage_history_matches_each_deal(data):
    history: dict[int, list] = {}
    for a in sorted(data["activities"], key=lambda a: (a["occurred_at"], a["id"])):
        if a["kind"] == "stage_change":
            history.setdefault(a["deal_id"], []).append(a["meta"])
    for deal in data["deals"]:
        steps = history.get(deal["id"], [])
        path = ["new"] + [s["to"] for s in steps]
        assert path[-1] == deal["stage"], deal
        assert all(a["to"] == b["from"] for a, b in itertools.pairwise(steps))
        if deal["stage"] == "won":
            assert path == ["new", "qualified", "proposal", "negotiation", "won"]


def test_won_contacts_are_customers(data):
    contacts = {c["id"]: c for c in data["contacts"]}
    for deal in data["deals"]:
        if deal["stage"] == "won" and deal["contact_id"]:
            assert contacts[deal["contact_id"]]["status"] == "customer"


def test_reset_puts_the_sample_back(client, conn):
    seed.reset()
    first = client.get("/api/dashboard").json()
    org = client.get("/api/organizations?page_size=1").json()["items"][0]
    client.delete(f"/api/organizations/{org['id']}")
    client.post("/api/organizations", json={"name": "Scratch"})
    seed.reset()
    assert client.get("/api/dashboard").json() == first
    assert client.get("/api/organizations").json()["total"] == 20
    assert client.get("/api/organizations?q=Scratch").json()["total"] == 0


def test_first_start_fills_an_empty_database(monkeypatch):
    from fastapi.testclient import TestClient

    from backend.app.main import app

    monkeypatch.setenv("ACCOUNTABLE_SEED_ON_START", "1")
    with TestClient(app) as c:
        assert c.get("/api/organizations").json()["total"] == 20
        c.post("/api/organizations", json={"name": "Mine"})
    with TestClient(app) as c:  # not empty any more: left alone
        assert c.get("/api/organizations").json()["total"] == 21


def test_dashboard_figures_are_all_non_zero(client):
    seed.reset()
    d = client.get("/api/dashboard").json()
    assert d["pipeline"]["open_value"] > 0 and d["pipeline"]["late_count"] == 5
    assert d["won_this_month"]["value"] > 0
    assert 0.3 < d["win_rate"]["rate"] < 0.8
    assert all(m["won_value"] > 0 for m in d["monthly"])
    assert all(f["value"] > 0 for f in d["funnel"])
    assert all(s["value"] > 0 for s in d["open_by_stage"])
    assert d["follow_ups"]["overdue_count"] == 8 and d["follow_ups"]["upcoming_count"] == 10
    assert len(d["recent"]) == 12


def test_cli_needs_a_flag():
    with pytest.raises(SystemExit):
        seed.main([])
