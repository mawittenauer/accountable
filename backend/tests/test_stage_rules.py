"""B1, B2: usual probabilities, and a typed probability kept until the stage changes."""

import pytest

USUAL = {"new": 10, "qualified": 20, "proposal": 40, "negotiation": 60, "won": 100, "lost": 0}


@pytest.mark.parametrize("stage,probability", USUAL.items())
def test_new_deal_gets_its_stage_probability(make, stage, probability):
    assert make.deal(stage=stage)["probability"] == probability


def test_typed_probability_kept_until_stage_changes(client, make):
    deal = make.deal(stage="proposal")
    r = client.patch(f"/api/deals/{deal['id']}", json={"probability": 55})
    assert r.json()["probability"] == 55
    r = client.patch(f"/api/deals/{deal['id']}", json={"name": "Renamed", "value": 99})
    assert r.json()["probability"] == 55
    r = client.patch(f"/api/deals/{deal['id']}", json={"stage": "negotiation", "probability": 55})
    assert r.json()["probability"] == 60  # the form sends the old value back; the stage wins
    r = client.post(f"/api/deals/{deal['id']}/move", json={"stage": "qualified"})
    assert r.json()["deal"]["probability"] == 20


def test_probability_typed_with_a_stage_change_is_kept(client, make):
    deal = make.deal(stage="new")
    r = client.patch(f"/api/deals/{deal['id']}", json={"stage": "proposal", "probability": 35})
    assert r.json()["stage"] == "proposal" and r.json()["probability"] == 35


def test_probability_given_at_creation_is_kept(make):
    assert make.deal(stage="new", probability=33)["probability"] == 33


def test_probability_must_be_0_to_100(client, make):
    deal = make.deal()
    assert client.patch(f"/api/deals/{deal['id']}", json={"probability": 101}).status_code == 422
