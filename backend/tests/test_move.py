"""B3, B4, B14 and spec concern 3: moving a deal on the board."""

from backend.tests.conftest import TODAY


def move(client, deal, stage, before=None, after=None):
    body = {"stage": stage}
    if before is not None:
        body["before_id"] = before["id"]
    if after is not None:
        body["after_id"] = after["id"]
    r = client.post(f"/api/deals/{deal['id']}/move", json=body)
    assert r.status_code == 200, r.text
    return r.json()


def timeline(client, kind, id):
    return client.get(f"/api/{kind}/{id}/timeline").json()["items"]


def stage_entries(client, deal):
    return [e for e in timeline(client, "deals", deal["id"]) if e["kind"] == "stage_change"]


def test_move_adds_exactly_one_entry(client, make):
    deal = make.deal(stage="proposal")
    result = move(client, deal, "negotiation")
    assert result["deal"]["stage"] == "negotiation" and result["deal"]["probability"] == 60
    entries = stage_entries(client, deal)
    assert [e["description"] for e in entries] == ["Moved from Proposal to Negotiation"]
    assert entries[0]["meta"] == {"from": "proposal", "to": "negotiation"}


def test_reordering_in_the_same_column_adds_no_entry(client, make):
    a, b = make.deal("A"), make.deal("B")
    move(client, a, "new", before=b)
    assert stage_entries(client, a) == []


def test_won_sets_close_date_and_makes_a_customer_once(client, make):
    contact = make.contact(status="lead")
    deal = make.deal(stage="negotiation", contact_id=contact["id"], close_date="2027-03-01")
    result = move(client, deal, "won")
    assert result["deal"]["close_date"] == TODAY.isoformat()
    assert result["deal"]["probability"] == 100
    assert result["contact"]["status"] == "customer"
    assert client.get(f"/api/contacts/{contact['id']}").json()["status"] == "customer"
    became = [e for e in timeline(client, "contacts", contact["id"]) if e["kind"] == "status_change"]
    assert [e["description"] for e in became] == ["Became a customer"]

    second = make.deal("Second", stage="proposal", contact_id=contact["id"])
    assert move(client, second, "won")["contact"] is None
    became = [e for e in timeline(client, "contacts", contact["id"]) if e["kind"] == "status_change"]
    assert len(became) == 1


def test_existing_customer_gets_no_entry(client, make):
    contact = make.contact(status="customer")
    deal = make.deal(contact_id=contact["id"])
    assert move(client, deal, "won")["contact"] is None
    assert all(e["kind"] != "status_change" for e in timeline(client, "contacts", contact["id"]))


def test_lost_sets_close_date_only(client, make):
    contact = make.contact(status="qualified")
    deal = make.deal(stage="proposal", contact_id=contact["id"], close_date="2027-01-15")
    result = move(client, deal, "lost")
    assert result["deal"]["close_date"] == TODAY.isoformat() and result["deal"]["probability"] == 0
    assert result["contact"] is None
    assert client.get(f"/api/contacts/{contact['id']}").json()["status"] == "qualified"


def test_deal_without_contact_moves_to_won(client, make):
    deal = make.deal(stage="proposal")
    result = move(client, deal, "won")
    assert result["deal"]["stage"] == "won" and result["contact"] is None


def test_moving_back_out_of_won_follows_concern_3(client, make):
    contact = make.contact()
    deal = make.deal(stage="negotiation", contact_id=contact["id"])
    move(client, deal, "won")
    result = move(client, deal, "proposal")
    assert result["deal"]["probability"] == 40  # the new stage's probability
    assert result["deal"]["close_date"] == TODAY.isoformat()  # kept, and editable
    assert client.get(f"/api/contacts/{contact['id']}").json()["status"] == "customer"  # stays
    assert [e["description"] for e in stage_entries(client, deal)] == [
        "Moved from Won to Proposal",
        "Moved from Negotiation to Won",
    ]
    r = client.patch(f"/api/deals/{deal['id']}", json={"close_date": "2027-02-01"})
    assert r.json()["close_date"] == "2027-02-01"


def test_move_response_has_new_totals(client, make):
    deal = make.deal(stage="new", value=1000)
    make.deal(stage="proposal", value=500)
    totals = move(client, deal, "won")["totals"]
    assert totals["open_value"] == 500 and totals["open_count"] == 1 and totals["expected"] == 200


def column_order(client, stage):
    col = next(c for c in client.get("/api/pipeline").json()["columns"] if c["stage"] == stage)
    return [d["name"] for d in col["deals"]]


def test_position_between_neighbours_and_survives_reading_back(client, make):
    c, b, a = make.deal("C"), make.deal("B"), make.deal("A")  # new deals go on top
    assert column_order(client, "new") == ["A", "B", "C"]
    x = make.deal("X", stage="proposal")
    move(client, x, "new", before=a, after=b)
    assert column_order(client, "new") == ["A", "X", "B", "C"]
    move(client, a, "new", before=c)  # to the bottom
    assert column_order(client, "new") == ["X", "B", "C", "A"]
    move(client, c, "new", after=x)  # to the top
    assert column_order(client, "new") == ["C", "X", "B", "A"]
    y = make.deal("Y", stage="proposal")
    move(client, y, "qualified")  # into an empty column
    assert column_order(client, "qualified") == ["Y"]


def test_new_deal_in_a_column_goes_on_top(client, make):
    make.deal("Old", stage="proposal")
    make.deal("Newer", stage="proposal")
    assert column_order(client, "proposal") == ["Newer", "Old"]


def test_positions_renumber_when_too_close(client, make):
    make.deal("Bottom")
    top = make.deal("Top")
    movers = [make.deal(f"M{i}", stage="proposal") for i in range(40)]
    for m in movers:  # each one squeezed just under Top halves the gap
        move(client, m, "new", before=top, after=_below(client, top))
    order = column_order(client, "new")
    assert order[0] == "Top" and order[-1] == "Bottom"
    assert order[1:-1] == [f"M{i}" for i in reversed(range(40))]
    positions = [
        d["position"]
        for d in next(c for c in client.get("/api/pipeline").json()["columns"] if c["stage"] == "new")["deals"]
    ]
    assert positions == sorted(positions) and len(set(positions)) == len(positions)


def _below(client, card):
    col = next(c for c in client.get("/api/pipeline").json()["columns"] if c["stage"] == "new")["deals"]
    ids = [d["id"] for d in col]
    return col[ids.index(card["id"]) + 1]


def test_neighbour_must_be_in_the_column(client, make):
    a, b = make.deal("A", stage="new"), make.deal("B", stage="proposal")
    r = client.post(f"/api/deals/{a['id']}/move", json={"stage": "new", "before_id": b["id"]})
    assert r.status_code == 422


def test_stage_change_from_the_form_also_logs_and_wins(client, make):
    contact = make.contact()
    deal = make.deal(stage="proposal", contact_id=contact["id"])
    r = client.patch(f"/api/deals/{deal['id']}", json={"stage": "won"})
    assert r.json()["close_date"] == TODAY.isoformat()
    assert client.get(f"/api/contacts/{contact['id']}").json()["status"] == "customer"
    assert [e["description"] for e in stage_entries(client, deal)] == ["Moved from Proposal to Won"]
