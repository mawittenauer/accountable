"""The database engine, the SQLite pragmas and the transaction helper."""

from collections.abc import Generator, Iterator
from contextlib import contextmanager
from pathlib import Path

import sqlalchemy as sa
from sqlalchemy import event
from sqlalchemy.engine import Connection, Engine

from . import config

_engines: dict[str, Engine] = {}


def _engine_for(url: str) -> Engine:
    if url in _engines:
        return _engines[url]
    if url.startswith("sqlite:///"):
        Path(url.removeprefix("sqlite:///")).parent.mkdir(parents=True, exist_ok=True)
    engine = sa.create_engine(url)
    if engine.dialect.name == "sqlite":

        @event.listens_for(engine, "connect")
        def _pragmas(dbapi_conn, _record) -> None:  # the one SQLite-only part
            cur = dbapi_conn.cursor()
            cur.execute("PRAGMA foreign_keys=ON")
            cur.execute("PRAGMA journal_mode=WAL")
            cur.execute("PRAGMA busy_timeout=5000")
            cur.execute("PRAGMA synchronous=NORMAL")
            cur.close()

    _engines[url] = engine
    return engine


def get_engine() -> Engine:
    return _engine_for(config.database_url())


def dispose_engines() -> None:
    """Close every pooled connection, as if the app had stopped."""
    for engine in _engines.values():
        engine.dispose()
    _engines.clear()


@contextmanager
def transaction(conn: Connection) -> Generator[Connection]:
    """Run a block as one transaction, committed before the API responds (N2)."""
    if conn.in_transaction():
        conn.commit()
    with conn.begin():
        yield conn


def get_conn() -> Iterator[Connection]:
    """FastAPI dependency: one connection per request."""
    with get_engine().connect() as conn:
        yield conn


def run_migrations() -> None:
    """Bring the database up to the latest schema."""
    from alembic import command
    from alembic.config import Config

    cfg = Config(str(config.ROOT / "alembic.ini"))
    with get_engine().connect() as conn:
        cfg.attributes["connection"] = conn
        command.upgrade(cfg, "head")
        conn.commit()
