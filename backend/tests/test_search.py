"""The top bar's "Search everything"."""


def test_finds_every_kind(client, make):
    org = make.org("Harbor Freight")
    make.contact("Harriet Jones", organization_id=org["id"])
    make.deal("Harbor renewal", organization_id=org["id"])
    make.contact("Nobody")
    r = client.get("/api/search?q=har").json()
    assert [o["name"] for o in r["organizations"]] == ["Harbor Freight"]
    assert [c["name"] for c in r["contacts"]] == ["Harriet Jones"]
    assert r["contacts"][0]["detail"] == "Harbor Freight"
    assert [d["name"] for d in r["deals"]] == ["Harbor renewal"]


def test_caps_results(client, make):
    for i in range(12):
        make.contact(f"Sam {i}")
    assert len(client.get("/api/search?q=sam").json()["contacts"]) == 5
    assert len(client.get("/api/search?q=sam&limit=10").json()["contacts"]) == 10


def test_empty_query(client):
    assert client.get("/api/search?q=").json() == {"organizations": [], "contacts": [], "deals": []}
