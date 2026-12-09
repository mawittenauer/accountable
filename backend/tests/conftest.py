"""Each test gets its own database, a fixed today and an API client."""

import shutil
from collections.abc import Iterator
from datetime import date

import pytest
from fastapi.testclient import TestClient

TODAY = date(2026, 12, 7)


@pytest.fixture(scope="session")
def template_db(tmp_path_factory) -> str:
    """Migrate one empty database once; each test starts from a copy."""
    import os

    from backend.app import db

    path = tmp_path_factory.mktemp("template") / "template.db"
    os.environ["DATABASE_URL"] = f"sqlite:///{path.as_posix()}"
    db.run_migrations()
    db.dispose_engines()
    return str(path)


@pytest.fixture(autouse=True)
def database(template_db, tmp_path, monkeypatch) -> Iterator[str]:
    from backend.app import db

    path = tmp_path / "test.db"
    shutil.copy(template_db, path)
    url = f"sqlite:///{path.as_posix()}"
    monkeypatch.setenv("DATABASE_URL", url)
    monkeypatch.setenv("ACCOUNTABLE_TODAY", TODAY.isoformat())
    monkeypatch.setenv("ACCOUNTABLE_SEED_ON_START", "0")
    yield url
    db.dispose_engines()


@pytest.fixture
def conn():
    from backend.app.db import get_engine

    with get_engine().connect() as c:
        yield c


@pytest.fixture
def client():
    from backend.app.main import app

    with TestClient(app) as c:
        yield c


class Make:
    """Small helpers that build records through the API and return them."""

    def __init__(self, client: TestClient) -> None:
        self.client = client

    def _post(self, path: str, body: dict) -> dict:
        r = self.client.post(path, json=body)
        assert r.status_code == 201, r.text
        return r.json()

    def org(self, name="Acme Ltd", **kw) -> dict:
        return self._post("/api/organizations", {"name": name, **kw})

    def contact(self, name="Ada Lovelace", **kw) -> dict:
        return self._post("/api/contacts", {"name": name, **kw})

    def deal(self, name="Big deal", stage="new", value=1000, **kw) -> dict:
        return self._post("/api/deals", {"name": name, "stage": stage, "value": value, **kw})

    def activity(self, description="Called them", kind="call", occurred_at="2026-12-01T10:00:00", **kw) -> dict:
        body = {"kind": kind, "description": description, "occurred_at": occurred_at, **kw}
        return self._post("/api/activities", body)


@pytest.fixture
def make(client) -> Make:
    return Make(client)
