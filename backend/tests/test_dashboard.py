"""Dashboard figures on hand-built data (spec §4.4, concern 2, B9, SC6). Today is 2026-12-07."""

import pytest


def dash(client):
    r = client.get("/api/dashboard")
    assert r.status_code == 200
    return r.json()


@pytest.fixture
def built(client, make):
    ada = make.contact("Ada")
    # Won: this month, last month, and one just outside the 12 months.
    make.deal("Won Dec", stage="won", value=10000, close_date="2026-12-02", contact_id=ada["id"])
    make.deal("Won Dec 2", stage="won", value=5000, close_date="2026-12-07")
    make.deal("Won Nov", stage="won", value=3000, close_date="2026-11-15")
    make.deal("Won Jan", stage="won", value=2000, close_date="2026-01-31")
    make.deal("Won too old", stage="won", value=99999, close_date="2025-12-31")
    # Lost, with history: one from proposal, one from new.
    lost_p = make.deal("Lost P", stage="proposal", value=4000)
    client.post(f"/api/deals/{lost_p['id']}/move", json={"stage": "lost"})
    make.deal("Lost Feb", stage="lost", value=1000, close_date="2026-02-10")
    # Open.
    make.deal("Open N", stage="new", value=1000)
    make.deal("Open Q", stage="qualified", value=2000, close_date="2026-12-01")  # late
    make.deal("Open Neg", stage="negotiation", value=5000)
    return ada


def test_monthly_figures(client, built):
    months = dash(client)["monthly"]
    assert [m["month"] for m in months] == [f"2026-{i:02d}" for i in range(1, 13)]
    by = {m["month"]: m for m in months}
    assert by["2026-12"]["won_count"] == 2 and by["2026-12"]["won_value"] == 15000 and by["2026-12"]["to_date"]
    assert by["2026-11"]["won_value"] == 3000 and not by["2026-11"]["to_date"]
    assert by["2026-01"]["won_count"] == 1
    assert by["2026-12"]["lost_count"] == 1 and by["2026-02"]["lost_count"] == 1
    assert sum(m["won_count"] for m in months) == 4  # Dec 2025 is outside


def test_headline_figures(client, built):
    d = dash(client)
    assert d["today"] == "2026-12-07"
    assert d["won_this_month"] == {"count": 2, "value": 15000}
    assert d["win_rate"] == {"won": 4, "lost": 2, "rate": round(4 / 6, 4)}
    assert d["pipeline"] == {"open_count": 3, "open_value": 8000, "expected": 100 + 400 + 3000, "late_count": 1}


def test_funnel_from_stage_history(client, built):
    funnel = {f["stage"]: f for f in dash(client)["funnel"]}
    # Every deal was created today, so all count. Won: 5 deals (all stages).
    # Lost P reached proposal; Lost Feb has no history, so it counts at New only.
    # Open: N at new, Q at qualified, Neg at negotiation.
    won_value = 10000 + 5000 + 3000 + 2000 + 99999
    assert funnel["new"]["count"] == 5 + 2 + 3
    assert funnel["new"]["value"] == won_value + 4000 + 1000 + 1000 + 2000 + 5000
    assert funnel["qualified"]["count"] == 5 + 1 + 2
    assert funnel["proposal"]["count"] == 5 + 1 + 1
    assert funnel["proposal"]["value"] == won_value + 4000 + 5000
    assert funnel["negotiation"]["count"] == 5 + 1
    assert funnel["won"]["count"] == 5 and funnel["won"]["value"] == won_value
    values = [f["value"] for f in dash(client)["funnel"]]
    assert values == sorted(values, reverse=True)  # a true funnel narrows
    assert funnel["new"]["share"] == 1


def test_open_by_stage(client, built):
    rows = {r["stage"]: r for r in dash(client)["open_by_stage"]}
    assert list(rows) == ["new", "qualified", "proposal", "negotiation"]
    assert rows["negotiation"] == {"stage": "negotiation", "count": 1, "value": 5000, "expected": 3000}
    assert rows["proposal"]["count"] == 0


def test_follow_up_edges(client, make):
    ada = make.contact()
    for desc, due, done in [
        ("yesterday", "2026-12-06", False),
        ("long ago", "2026-11-01", False),
        ("today", "2026-12-07", False),
        ("in a week", "2026-12-14", False),
        ("too far", "2026-12-15", False),
        ("done overdue", "2026-12-01", True),
        ("done today", "2026-12-07", True),
    ]:
        make.activity(desc, contact_id=ada["id"], follow_up_date=due, done=done)
    make.activity("no follow-up", contact_id=ada["id"])
    f = dash(client)["follow_ups"]
    assert [a["description"] for a in f["overdue"]] == ["long ago", "yesterday"]
    assert [a["days"] for a in f["overdue"]] == [-36, -1]
    assert [a["description"] for a in f["upcoming"]] == ["today", "in a week"]
    assert f["overdue_count"] == 2 and f["upcoming_count"] == 2


def test_recent_activity_includes_system_entries(client, make):
    deal = make.deal()
    for i in range(15):
        make.activity(f"a{i}", deal_id=deal["id"], occurred_at="2026-11-01T09:00:00")
    client.post(f"/api/deals/{deal['id']}/move", json={"stage": "proposal"})
    recent = dash(client)["recent"]
    assert len(recent) == 12
    assert recent[0]["kind"] == "stage_change" and recent[0]["deal_name"] == deal["name"]


def test_winning_a_deal_and_adding_a_follow_up_change_the_figures(client, make, built):
    before = dash(client)
    deal = client.get("/api/deals?q=Open Neg").json()["items"][0]
    client.post(f"/api/deals/{deal['id']}/move", json={"stage": "won"})
    make.activity("Call back", contact_id=built["id"], follow_up_date="2026-12-09")
    after = dash(client)
    assert after["won_this_month"]["value"] == before["won_this_month"]["value"] + 5000
    assert after["win_rate"]["won"] == before["win_rate"]["won"] + 1
    assert after["pipeline"]["open_value"] == before["pipeline"]["open_value"] - 5000
    assert after["follow_ups"]["upcoming_count"] == before["follow_ups"]["upcoming_count"] + 1
    assert after["recent"][0]["description"] == "Moved from Negotiation to Won"
    assert "Call back" in [a["description"] for a in after["recent"]]


def test_empty_database(client):
    d = dash(client)
    assert d["win_rate"]["rate"] is None
    assert all(f["value"] == 0 and f["share"] == 0 for f in d["funnel"])
