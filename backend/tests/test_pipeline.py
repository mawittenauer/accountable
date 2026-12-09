"""B6 and spec concern 1: the board's columns and totals."""


def board(client):
    r = client.get("/api/pipeline")
    assert r.status_code == 200
    data = r.json()
    return data, {c["stage"]: c for c in data["columns"]}


def test_totals_leave_out_won_and_lost(client, make):
    make.deal("N", stage="new", value=1000)  # 10%
    make.deal("P", stage="proposal", value=2000, close_date="2026-12-01")  # 40%, late
    make.deal("P2", stage="proposal", value=500, probability=50)
    make.deal("W", stage="won", value=9000)
    make.deal("L", stage="lost", value=7000)
    data, cols = board(client)
    assert data["totals"] == {"open_count": 3, "open_value": 3500, "expected": 100 + 800 + 250, "late_count": 1}
    assert cols["proposal"]["count"] == 2 and cols["proposal"]["value"] == 2500 and cols["proposal"]["expected"] == 1050
    assert cols["new"]["value"] == 1000 and cols["new"]["expected"] == 100
    assert cols["qualified"]["count"] == 0 and cols["qualified"]["value"] == 0
    assert cols["won"]["count"] == 1 and cols["won"]["value"] == 9000
    assert cols["lost"]["count"] == 1 and cols["lost"]["value"] == 7000
    assert [c["stage"] for c in data["columns"]] == ["new", "qualified", "proposal", "negotiation", "won", "lost"]


def test_won_and_lost_show_only_the_last_90_days(client, make):
    make.deal("Recent win", stage="won", close_date="2026-09-08")  # 90 days ago: shown
    make.deal("Old win", stage="won", close_date="2026-09-07")  # 91 days: hidden
    make.deal("Older win", stage="won", close_date="2025-01-01")
    make.deal("Old loss", stage="lost", close_date="2026-01-01")
    make.deal("Recent loss", stage="lost", close_date="2026-12-01")
    make.deal("Ancient open", stage="new", close_date="2024-01-01")  # open columns show everything
    data, cols = board(client)
    assert [d["name"] for d in cols["won"]["deals"]] == ["Recent win"]
    assert cols["won"]["more"] == 2
    assert [d["name"] for d in cols["lost"]["deals"]] == ["Recent loss"]
    assert cols["lost"]["more"] == 1
    assert [d["name"] for d in cols["new"]["deals"]] == ["Ancient open"]
    assert cols["new"]["more"] == 0
    assert data["closed_since"] == "2026-09-08"


def test_cards_carry_what_the_board_shows(client, make):
    org = make.org("Acme")
    ada = make.contact("Ada Lovelace")
    make.deal(
        "Card", stage="proposal", value=1234, organization_id=org["id"], contact_id=ada["id"], close_date="2026-12-01"
    )
    _, cols = board(client)
    card = cols["proposal"]["deals"][0]
    assert card["organization_name"] == "Acme" and card["contact_name"] == "Ada Lovelace"
    assert card["is_late"] is True and card["value"] == 1234 and card["probability"] == 40
