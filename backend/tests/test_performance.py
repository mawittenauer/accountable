"""N4: speed with the full-size data (5,000 contacts, 2,000 deals, 20,000 activities)."""

import shutil
import time

import pytest
from fastapi.testclient import TestClient

from backend.app import db, seed

pytestmark = pytest.mark.slow

LIMITS_MS = {
    "/api/organizations": 200,
    "/api/organizations?q=ha&sort=deal_count&dir=desc": 200,
    "/api/contacts": 200,
    "/api/contacts?q=an&status=customer": 200,
    "/api/contacts?sort=organization&dir=desc&page=50": 200,
    "/api/deals?sort=stage": 200,
    "/api/deals?late=true": 200,
    "/api/search?q=ma": 200,
    "/api/organizations/1/timeline": 200,
    "/api/contacts/1/timeline": 200,
    "/api/dashboard": 300,
    "/api/pipeline": 500,
}


@pytest.fixture(scope="module")
def scaled_db(tmp_path_factory, template_db):
    import os

    path = tmp_path_factory.mktemp("scale") / "scale.db"
    shutil.copy(template_db, path)
    old = os.environ.get("DATABASE_URL")
    os.environ["DATABASE_URL"] = f"sqlite:///{path.as_posix()}"
    os.environ["ACCOUNTABLE_TODAY"] = "2026-12-07"
    seed.reset(seed.SCALE)
    db.dispose_engines()
    if old is not None:
        os.environ["DATABASE_URL"] = old
    return path


@pytest.fixture
def big(scaled_db, tmp_path, monkeypatch):
    monkeypatch.setenv("DATABASE_URL", f"sqlite:///{scaled_db.as_posix()}")
    from backend.app.main import app

    with TestClient(app) as c:
        yield c


def test_full_size_data_is_loaded(big):
    assert big.get("/api/contacts").json()["total"] == 5000
    assert big.get("/api/deals").json()["total"] == 2000


@pytest.mark.parametrize("url,limit", LIMITS_MS.items())
def test_response_times(big, url, limit):
    assert big.get(url).status_code == 200  # warm up
    timings = []
    for _ in range(5):
        start = time.perf_counter()
        r = big.get(url)
        timings.append((time.perf_counter() - start) * 1000)
        assert r.status_code == 200
    median = sorted(timings)[2]
    assert median < limit, f"{url} took {median:.0f} ms (limit {limit} ms)"
