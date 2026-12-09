"""Sample data (spec §4.7).

Built from a fixed random seed, with every date worked out from today, so a reset
always gives the same data and it always looks current.

    uv run python -m backend.app.seed --reset     # back to the sample data
    uv run python -m backend.app.seed --scale     # full size: 5,000 / 2,000 / 20,000
"""

import argparse
import itertools
import random
from dataclasses import dataclass
from datetime import date, datetime, time, timedelta

import sqlalchemy as sa
from faker import Faker
from sqlalchemy.engine import Connection

from . import db
from .context import Context
from .stages import LABELS, OPEN_STAGES, PROBABILITY
from .tables import activities, contacts, deals, organizations

SEED = 20261207


@dataclass(frozen=True)
class Size:
    organizations: int
    contacts: int
    deals: int
    activities: int  # notes, calls and emails; stage and status entries come on top
    open_deals: int
    won: int
    lost: int
    late: int
    overdue: int
    upcoming: int
    no_org_contacts: int


SAMPLE = Size(20, 80, 60, 300, 25, 20, 15, 5, 8, 10, 6)
SCALE = Size(1250, 5000, 2000, 20000, 600, 800, 600, 60, 40, 60, 200)

INDUSTRIES = ["SaaS", "Manufacturing", "Retail", "Healthcare", "Logistics", "Finance", "Hospitality"]

ORGANIZATIONS = [
    ("Kestrel Software", "SaaS"),
    ("Vantage Cloud", "SaaS"),
    ("Northwind Analytics", "SaaS"),
    ("Ironbridge Manufacturing", "Manufacturing"),
    ("Summit Fabrication", "Manufacturing"),
    ("Pioneer Packaging", "Manufacturing"),
    ("Lumen Retail Group", "Retail"),
    ("Quarry Lane Outfitters", "Retail"),
    ("Fieldstone Foods", "Retail"),
    ("Harborview Health", "Healthcare"),
    ("Oakridge Clinics", "Healthcare"),
    ("Redwood Medical Supply", "Healthcare"),
    ("Brightline Logistics", "Logistics"),
    ("Meridian Freight", "Logistics"),
    ("Bluewater Capital", "Finance"),
    ("Copperline Finance", "Finance"),
    ("Granite Ledger Partners", "Finance"),
    ("Silverleaf Hotels", "Hospitality"),
    ("Tidewater Inns", "Hospitality"),
    ("Cedar & Pine Hospitality", "Hospitality"),
]

NOTES = {
    "SaaS": "Runs on a mix of in-house tools; wants fewer systems.",
    "Manufacturing": "Two plants. Buying decisions go through operations.",
    "Retail": "Busy season is Q4, so avoid big changes in November.",
    "Healthcare": "Needs a data processing agreement before any trial.",
    "Logistics": "Fleet of about 120 vehicles across three depots.",
    "Finance": "Procurement asks for three quotes on anything over $25k.",
    "Hospitality": "Each property manager has a say; the group decides.",
}

JOB_TITLES = [
    "Operations Director",
    "Head of Procurement",
    "Finance Manager",
    "CEO",
    "COO",
    "IT Manager",
    "Office Manager",
    "Purchasing Lead",
    "General Manager",
    "Head of Sales",
    "CFO",
    "Project Manager",
    "Facilities Manager",
    "Customer Service Lead",
    "Owner",
]

DEAL_NAMES = {
    "SaaS": [
        "Analytics add-on",
        "Annual licence renewal",
        "SSO integration",
        "Data warehouse sync",
        "Team plan upgrade",
        "API access tier",
        "Reporting suite",
        "Platform migration",
    ],
    "Manufacturing": [
        "Line sensors",
        "ERP connector",
        "Quality audit tool",
        "Maintenance contract",
        "Shop floor tablets",
        "Inventory forecasting",
        "Safety training",
        "Packaging line upgrade",
    ],
    "Retail": [
        "POS refresh",
        "Loyalty programme",
        "Kiosk hardware",
        "Inventory forecasting",
        "Seasonal staffing tool",
        "E-commerce connector",
        "Store Wi-Fi upgrade",
        "Gift card platform",
    ],
    "Healthcare": [
        "Clinic scheduling suite",
        "Patient portal",
        "Telehealth rollout",
        "Records migration",
        "Compliance reporting",
        "Staff rostering",
        "Front desk tablets",
        "Lab results integration",
    ],
    "Logistics": [
        "Warehouse scanners",
        "Fleet tracking pilot",
        "Route optimisation",
        "Cold chain sensors",
        "Depot Wi-Fi upgrade",
        "Driver app rollout",
        "Yard management",
        "Proof of delivery",
    ],
    "Finance": [
        "Risk dashboard",
        "Treasury sync",
        "Data room licences",
        "Payroll integration",
        "Audit trail module",
        "Client onboarding portal",
        "Expense automation",
        "Reporting suite",
    ],
    "Hospitality": [
        "Hotel booking API",
        "Guest Wi-Fi upgrade",
        "Spa booking module",
        "Housekeeping app",
        "Staff training",
        "Revenue management",
        "Front desk tablets",
        "Loyalty programme",
    ],
}

CALLS = [
    "Call with {first}: walked through pricing and next steps.",
    "Discovery call with {first}. Main pain point is manual reporting.",
    "Quick call with {first} about the timeline. They want to start next quarter.",
    "{first} called back with questions about support hours.",
    "Call with {first} and their finance team about payment terms.",
    "Left a voicemail for {first}.",
]
EMAILS = [
    "Sent {first} the proposal and a short summary of options.",
    "Emailed {first} the case study they asked for.",
    "{first} replied: they need sign-off from their director.",
    "Sent a recap of today's meeting to {first}.",
    "Emailed {first} a revised quote with the volume discount.",
    "{first} asked for references. Sent two.",
]
NOTES_TEXT = [
    "Met {first} at the trade show. Interested in a demo.",
    "{first} prefers email over calls.",
    "Budget is approved for this year; decision expected within a month.",
    "Competitor is already in for a trial. We need to show value fast.",
    "{first} is moving to a new role next quarter; find out who takes over.",
    "Good meeting on site with {first}. Saw the current setup.",
]
FOLLOW_UPS = [
    ("call", "Call {first} to check they received the proposal."),
    ("email", "Send {first} the revised quote."),
    ("call", "Check in with {first} after the trial."),
    ("email", "Send {first} the contract for signature."),
    ("note", "Prepare the demo for {first}'s team."),
    ("call", "Ask {first} about the budget decision."),
    ("email", "Share the onboarding plan with {first}."),
]


def _at(day: date, rng: random.Random) -> datetime:
    """A business-hours time on that day (UTC)."""
    return datetime.combine(day, time(rng.randint(8, 17), rng.choice([0, 10, 15, 20, 30, 40, 45, 50])))


def _value(rng: random.Random) -> int:
    """Whole dollars from $2,000 to $150,000, skewed towards smaller deals, in cents."""
    dollars = 2000 * (75 ** rng.random())
    return int(round(dollars / 500) * 500) * 100


def _sentence(text: str) -> str:
    return text[0].upper() + text[1:]


def _slug(name: str) -> str:
    return "".join(ch for ch in name.lower().replace("&", "and") if ch.isalnum())


class _Builder:
    def __init__(self, today: date, size: Size, now: datetime | None = None) -> None:
        self.today = today
        self.now = now
        self.size = size
        self.rng = random.Random(SEED)
        self.fake = Faker("en_US")
        self.fake.seed_instance(SEED)
        self.orgs: list[dict] = []
        self.contacts: list[dict] = []
        self.deals: list[dict] = []
        self.activities: list[dict] = []

    def ago(self, days: int) -> date:
        return self.today - timedelta(days=days)

    # ----- organizations and contacts --------------------------------------------

    def build_organizations(self) -> None:
        names = list(ORGANIZATIONS)
        while len(names) < self.size.organizations:
            names.append((self.fake.unique.company(), self.rng.choice(INDUSTRIES)))
        for i, (name, industry) in enumerate(names[: self.size.organizations], start=1):
            created = _at(self.ago(self.rng.randint(200, 420)), self.rng)
            self.orgs.append(
                {
                    "id": i,
                    "name": name,
                    "website": f"{_slug(name)}.example.com",
                    "industry": industry,
                    "notes": NOTES[industry] if self.rng.random() < 0.6 else None,
                    "created_at": created,
                    "updated_at": created,
                }
            )

    def build_contacts(self) -> None:
        n = self.size.contacts
        n_customers = round(n * 0.35)
        n_qualified = round(n * 0.25)
        statuses = ["customer"] * n_customers + ["qualified"] * n_qualified
        statuses += ["lead"] * (n - len(statuses))
        self.rng.shuffle(statuses)
        no_org = set(self.rng.sample(range(n), self.size.no_org_contacts))
        for i in range(n):
            first, last = self.fake.first_name(), self.fake.last_name()
            org = None if i in no_org else self.orgs[i % len(self.orgs)]
            domain = org["website"] if org else "mail.example.com"
            created = _at(self.ago(self.rng.randint(120, 400)), self.rng)
            self.contacts.append(
                {
                    "id": i + 1,
                    "name": f"{first} {last}",
                    "email": f"{first.lower()}.{last.lower()}{'' if org else i}@{domain}".replace("'", ""),
                    "phone": f"(555) {self.rng.randint(100, 999)}-{self.rng.randint(1000, 9999)}",
                    "job_title": self.rng.choice(JOB_TITLES) if self.rng.random() < 0.85 else None,
                    "organization_id": org["id"] if org else None,
                    "status": statuses[i],
                    "created_at": created,
                    "updated_at": created,
                }
            )

    # ----- deals and their stage history -------------------------------------------

    def _close_dates(self, count: int, every_month: bool) -> list[date]:
        """Close dates over the last 12 months; with every_month, each month gets one."""
        months = []
        for back in range(12):
            index = self.today.year * 12 + self.today.month - 1 - back
            months.append(date(index // 12, index % 12 + 1, 1))
        chosen = list(months) if every_month else []
        while len(chosen) < count:
            chosen.append(self.rng.choice(months))
        out = []
        for start in chosen[:count]:
            last = (
                self.today
                if (start.year, start.month) == (self.today.year, self.today.month)
                else (date(start.year + start.month // 12, start.month % 12 + 1, 1) - timedelta(days=1))
            )
            out.append(start + timedelta(days=self.rng.randint(0, (last - start).days)))
        return out

    def build_deals(self) -> None:
        size = self.size
        plans: list[tuple[str, date | None, str | None]] = []  # (stage, close date, lost from)
        for close in self._close_dates(size.won, every_month=True):
            plans.append(("won", close, None))
        for close in self._close_dates(size.lost, every_month=False):
            plans.append(("lost", close, self.rng.choice(OPEN_STAGES)))
        for i in range(size.open_deals):
            plans.append((OPEN_STAGES[i % 4], None, None))
        while len(plans) < size.deals:  # at full size, the rest are closed deals from earlier years
            stage = self.rng.choice(["won", "lost"])
            close = self.ago(self.rng.randint(370, 1000))
            plans.append((stage, close, self.rng.choice(OPEN_STAGES) if stage == "lost" else None))
        self.rng.shuffle(plans)

        late_left = size.late
        customers = [c for c in self.contacts if c["status"] == "customer"]
        others = [c for c in self.contacts if c["status"] != "customer"]
        converted: set[int] = set()
        positions = {s: 0 for s in LABELS}

        for id, (stage, close, lost_from) in enumerate(plans, start=1):
            if stage == "won":
                contact = self.rng.choice(customers)
            elif self.rng.random() < 0.08:
                contact = None
            else:
                contact = self.rng.choice(others if self.rng.random() < 0.7 else customers)
            org_id = contact["organization_id"] if contact else self.rng.choice(self.orgs)["id"]
            org = self.orgs[org_id - 1] if org_id else None

            if stage in OPEN_STAGES:
                created_day = self.ago(self.rng.randint(10, 160))
                if late_left > 0:
                    close = self.ago(self.rng.randint(1, 25))
                    late_left -= 1
                else:
                    close = self.today + timedelta(days=self.rng.randint(5, 120))
                end_day = self.today
            else:
                assert close is not None, "closed deals are planned with their close date"
                created_day = close - timedelta(days=self.rng.randint(20, 120))
                end_day = close

            path = self._path(stage, lost_from)
            created_at = _at(created_day, self.rng)
            industry = org["industry"] if org else self.rng.choice(INDUSTRIES)
            value = _value(self.rng)
            deal = {
                "id": id,
                "name": self.rng.choice(DEAL_NAMES[industry]),
                "organization_id": org_id,
                "contact_id": contact["id"] if contact else None,
                "stage": stage,
                "value_cents": value,
                "probability": PROBABILITY[stage],
                "close_date": close,
                "position": float(positions[stage]),
                "created_at": created_at,
                "updated_at": created_at,
            }
            positions[stage] += 1
            self.deals.append(deal)
            self._stage_history(deal, path, created_day, end_day, converted)

        # Open-stage probabilities that someone adjusted by hand, now and then.
        for deal in self.deals:
            if deal["stage"] in OPEN_STAGES and self.rng.random() < 0.15:
                deal["probability"] = min(95, max(5, deal["probability"] + self.rng.choice([-10, -5, 5, 10, 15])))

    def _path(self, stage: str, lost_from: str | None) -> list[str]:
        if stage == "lost":
            assert lost_from is not None, "lost deals are planned with the stage they were lost from"
            reached = OPEN_STAGES[: OPEN_STAGES.index(lost_from) + 1]
            return [*reached, "lost"]
        if stage == "won":
            return [*OPEN_STAGES, "won"]
        return OPEN_STAGES[: OPEN_STAGES.index(stage) + 1]

    def _stage_history(self, deal: dict, path: list[str], start: date, end: date, converted: set[int]) -> None:
        steps = len(path) - 1
        if steps == 0:
            return
        span = max((end - start).days, steps)
        days = sorted(self.rng.sample(range(1, span + 1), steps)) if span >= steps else list(range(1, steps + 1))
        days[-1] = (end - start).days if deal["stage"] in ("won", "lost") else days[-1]
        for (old, new), offset in zip(itertools.pairwise(path), days):
            when = _at(start + timedelta(days=offset), self.rng)
            if when.date() > self.today:
                when = _at(self.today, self.rng).replace(hour=8)
            self.activities.append(
                {
                    "kind": "stage_change",
                    "description": f"Moved from {LABELS[old]} to {LABELS[new]}",
                    "occurred_at": when,
                    "contact_id": deal["contact_id"],
                    "deal_id": deal["id"],
                    "follow_up_date": None,
                    "done": False,
                    "meta": {"from": old, "to": new},
                }
            )
            if new == "won" and deal["contact_id"] and deal["contact_id"] not in converted:
                converted.add(deal["contact_id"])
                self.activities.append(
                    {
                        "kind": "status_change",
                        "description": "Became a customer",
                        "occurred_at": when + timedelta(seconds=1),
                        "contact_id": deal["contact_id"],
                        "deal_id": None,
                        "follow_up_date": None,
                        "done": False,
                        "meta": {"from": "qualified", "to": "customer", "deal_id": deal["id"]},
                    }
                )

    # ----- notes, calls and emails ---------------------------------------------------

    def build_activities(self) -> None:
        size = self.size
        by_id = {c["id"]: c for c in self.contacts}
        follow_ups = (
            [("overdue", self.rng.randint(1, 21)) for _ in range(size.overdue)]
            + [("upcoming", self.rng.randint(0, 7)) for _ in range(size.upcoming)]
            + [("done", self.rng.randint(1, 60)) for _ in range(max(6, size.overdue))]
            + [("later", self.rng.randint(9, 40)) for _ in range(max(4, size.upcoming // 2))]
        )
        open_deals = [d for d in self.deals if d["stage"] in OPEN_STAGES]
        for i in range(size.activities):
            follow = follow_ups[i] if i < len(follow_ups) else None
            # Follow-ups sit on open deals or on contacts; the rest are spread around.
            if follow:
                deal = self.rng.choice(open_deals) if self.rng.random() < 0.7 else None
            elif self.rng.random() < 0.6:
                deal = self.rng.choice(self.deals)
            else:
                deal = None
            if deal:
                contact = by_id.get(deal["contact_id"]) if deal["contact_id"] else None
                start = deal["created_at"].date()
                end = deal["close_date"] if deal["stage"] in ("won", "lost") else self.today
            else:
                contact = self.rng.choice(self.contacts)
                start, end = self.ago(300), self.today
            first = contact["name"].split(" ")[0] if contact else "the buyer"
            end = min(end, self.today)
            occurred_day = start + timedelta(days=self.rng.randint(0, max((end - start).days, 0)))

            if follow:
                kind, template = self.rng.choice(FOLLOW_UPS)
                state, days = follow
                due = {
                    "overdue": self.today - timedelta(days=days),
                    "upcoming": self.today + timedelta(days=days),
                    "done": self.today - timedelta(days=days),
                    "later": self.today + timedelta(days=days),
                }[state]
                occurred_day = min(occurred_day, due - timedelta(days=1), self.today)
                occurred_day = max(occurred_day, due - timedelta(days=30))
                done = state == "done"
            else:
                kind = self.rng.choices(["note", "call", "email"], weights=[3, 4, 4])[0]
                template = self.rng.choice({"note": NOTES_TEXT, "call": CALLS, "email": EMAILS}[kind])
                due, done = None, False
            self.activities.append(
                {
                    "kind": kind,
                    "description": _sentence(template.format(first=first)),
                    "occurred_at": _at(min(occurred_day, self.today), self.rng),
                    "contact_id": contact["id"] if contact else None,
                    "deal_id": deal["id"] if deal else None,
                    "follow_up_date": due,
                    "done": done,
                    "meta": None,
                }
            )
        for a in self.activities:
            a["created_at"] = a["updated_at"] = a["occurred_at"]

    def _nothing_after(self, now: datetime) -> None:
        """Business-hours times on today's date can be later than now. Pull those back to
        just before now, in the same order, so anything the user does next is the newest."""
        cutoff = now.replace(microsecond=0) - timedelta(minutes=1)
        later = sorted((a for a in self.activities if a["occurred_at"] > cutoff), key=lambda a: a["occurred_at"])
        if later:
            # Spread them evenly after the latest entry that stays put, so every order is kept.
            floor = max(
                (a["occurred_at"] for a in self.activities if a["occurred_at"] <= cutoff),
                default=cutoff - timedelta(hours=1),
            )
            step = (cutoff - floor) / (len(later) + 1)
            for i, a in enumerate(later, start=1):
                a["occurred_at"] = (
                    (floor + step * i).replace(microsecond=0) if step >= timedelta(seconds=1) else floor + step * i
                )
                a["created_at"] = a["updated_at"] = a["occurred_at"]
        for row in (*self.orgs, *self.contacts, *self.deals):
            if row["created_at"] > cutoff:
                row["created_at"] = row["updated_at"] = cutoff

    def build(self) -> dict[str, list[dict]]:
        self.build_organizations()
        self.build_contacts()
        self.build_deals()
        self.build_activities()
        if self.now is not None:
            self._nothing_after(self.now)
        self.activities.sort(key=lambda a: a["occurred_at"])
        for i, a in enumerate(self.activities, start=1):
            a["id"] = i
        return {
            "organizations": self.orgs,
            "contacts": self.contacts,
            "deals": self.deals,
            "activities": self.activities,
        }


def generate(today: date, size: Size = SAMPLE, now: datetime | None = None) -> dict[str, list[dict]]:
    """The sample data for today. Given now, nothing is dated after it."""
    return _Builder(today, size, now).build()


TABLES = [("organizations", organizations), ("contacts", contacts), ("deals", deals), ("activities", activities)]


def _clear(conn: Connection) -> None:
    for _, table in reversed(TABLES):
        conn.execute(sa.delete(table))


def _insert(conn: Connection, data: dict[str, list[dict]]) -> None:
    for name, table in TABLES:
        rows = data[name]
        for start in range(0, len(rows), 2000):
            conn.execute(sa.insert(table), rows[start : start + 2000])


def is_empty(conn: Connection) -> bool:
    return all(conn.execute(sa.select(sa.func.count()).select_from(t)).scalar_one() == 0 for _, t in TABLES)


def reset(size: Size = SAMPLE) -> None:
    """Drop the data, run the migrations and load the sample data."""
    db.run_migrations()
    ctx = Context()
    data = generate(ctx.today(), size, ctx.now())
    with db.get_engine().begin() as conn:
        _clear(conn)
        _insert(conn, data)


def load_if_empty() -> None:
    """A new, empty database gets the sample data on first start (N3)."""
    with db.get_engine().begin() as conn:
        if is_empty(conn):
            ctx = Context()
            _insert(conn, generate(ctx.today(), now=ctx.now()))


def main(argv: list[str] | None = None) -> None:
    parser = argparse.ArgumentParser(description="Load Accountable's sample data.")
    parser.add_argument("--reset", action="store_true", help="replace all data with the sample data")
    parser.add_argument("--scale", action="store_true", help="load the full-size data (5,000 / 2,000 / 20,000)")
    args = parser.parse_args(argv)
    if not (args.reset or args.scale):
        parser.error("choose --reset or --scale; both replace all your data")
    size = SCALE if args.scale else SAMPLE
    reset(size)
    print(
        f"Loaded the {'full-size' if args.scale else 'sample'} data: {size.organizations} organizations, "
        f"{size.contacts} contacts, {size.deals} deals."
    )


if __name__ == "__main__":
    main()
