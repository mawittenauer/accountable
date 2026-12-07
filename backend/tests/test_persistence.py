"""N2: a change is still there after the app restarts on the same database file."""

from fastapi.testclient import TestClient

from backend.app import db
from backend.app.main import app


def test_change_survives_restart():
    with TestClient(app) as c:
        org = c.post("/api/organizations", json={"name": "Kept Ltd"}).json()
        c.patch(f"/api/organizations/{org['id']}", json={"industry": "Retail"})
        deal = c.post("/api/deals", json={"name": "Kept deal", "stage": "new", "value": 10}).json()
        c.post(f"/api/deals/{deal['id']}/move", json={"stage": "won"})
    db.dispose_engines()  # every connection closed, as when the app stops

    with TestClient(app) as c:
        got = c.get(f"/api/organizations/{org['id']}").json()
        assert got["name"] == "Kept Ltd" and got["industry"] == "Retail"
        assert c.get(f"/api/deals/{deal['id']}").json()["stage"] == "won"
        assert c.get(f"/api/deals/{deal['id']}/timeline").json()["items"][0]["kind"] == "stage_change"
