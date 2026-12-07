"""The database tables, in SQLAlchemy Core.

Nothing here is specific to SQLite, so the same tables work on Postgres.
"""

import sqlalchemy as sa

metadata = sa.MetaData(
    naming_convention={
        "ix": "ix_%(column_0_label)s",
        "uq": "uq_%(table_name)s_%(column_0_name)s",
        "ck": "ck_%(table_name)s_%(constraint_name)s",
        "fk": "fk_%(table_name)s_%(column_0_name)s_%(referred_table_name)s",
        "pk": "pk_%(table_name)s",
    }
)


def _timestamps() -> list[sa.Column]:
    return [
        sa.Column("created_at", sa.DateTime, nullable=False),
        sa.Column("updated_at", sa.DateTime, nullable=False),
    ]


organizations = sa.Table(
    "organizations",
    metadata,
    sa.Column("id", sa.Integer, primary_key=True),
    sa.Column("name", sa.String(200), nullable=False),
    sa.Column("website", sa.String(300)),
    sa.Column("industry", sa.String(100)),
    sa.Column("notes", sa.Text),
    *_timestamps(),
)

contacts = sa.Table(
    "contacts",
    metadata,
    sa.Column("id", sa.Integer, primary_key=True),
    sa.Column("name", sa.String(200), nullable=False),
    sa.Column("email", sa.String(300)),
    sa.Column("phone", sa.String(50)),
    sa.Column("job_title", sa.String(200)),
    sa.Column(
        "organization_id",
        sa.Integer,
        sa.ForeignKey("organizations.id", ondelete="SET NULL"),
        index=True,
    ),
    sa.Column("status", sa.String(20), nullable=False, server_default="lead", index=True),
    *_timestamps(),
    sa.CheckConstraint("status IN ('lead', 'qualified', 'customer')", name="status"),
)

deals = sa.Table(
    "deals",
    metadata,
    sa.Column("id", sa.Integer, primary_key=True),
    sa.Column("name", sa.String(200), nullable=False),
    sa.Column(
        "organization_id",
        sa.Integer,
        sa.ForeignKey("organizations.id", ondelete="SET NULL"),
        index=True,
    ),
    sa.Column(
        "contact_id",
        sa.Integer,
        sa.ForeignKey("contacts.id", ondelete="SET NULL"),
        index=True,
    ),
    sa.Column("stage", sa.String(20), nullable=False),
    sa.Column("value_cents", sa.BigInteger, nullable=False),
    sa.Column("probability", sa.Integer, nullable=False),
    sa.Column("close_date", sa.Date, index=True),
    sa.Column("position", sa.Float, nullable=False, server_default="0"),
    *_timestamps(),
    sa.CheckConstraint(
        "stage IN ('new', 'qualified', 'proposal', 'negotiation', 'won', 'lost')",
        name="stage",
    ),
    sa.CheckConstraint("value_cents >= 0", name="value"),
    sa.CheckConstraint("probability >= 0 AND probability <= 100", name="probability"),
)

activities = sa.Table(
    "activities",
    metadata,
    sa.Column("id", sa.Integer, primary_key=True),
    sa.Column("kind", sa.String(20), nullable=False),
    sa.Column("description", sa.Text, nullable=False),
    sa.Column("occurred_at", sa.DateTime, nullable=False, index=True),
    sa.Column("contact_id", sa.Integer, sa.ForeignKey("contacts.id", ondelete="SET NULL")),
    sa.Column("deal_id", sa.Integer, sa.ForeignKey("deals.id", ondelete="CASCADE")),
    sa.Column("follow_up_date", sa.Date),
    sa.Column("done", sa.Boolean, nullable=False, server_default=sa.false()),
    sa.Column("meta", sa.JSON),
    *_timestamps(),
    sa.CheckConstraint(
        "kind IN ('note', 'call', 'email', 'stage_change', 'status_change')", name="kind"
    ),
    sa.CheckConstraint("contact_id IS NOT NULL OR deal_id IS NOT NULL", name="linked"),
)

sa.Index("ix_organizations_name_lower", sa.func.lower(organizations.c.name))
sa.Index("ix_contacts_name_lower", sa.func.lower(contacts.c.name))
sa.Index("ix_deals_name_lower", sa.func.lower(deals.c.name))
sa.Index("ix_deals_stage_position", deals.c.stage, deals.c.position)
sa.Index("ix_activities_contact_occurred", activities.c.contact_id, activities.c.occurred_at)
sa.Index("ix_activities_deal_occurred", activities.c.deal_id, activities.c.occurred_at)
sa.Index(
    "ix_activities_open_follow_ups",
    activities.c.follow_up_date,
    sqlite_where=sa.and_(activities.c.done == sa.false(), activities.c.follow_up_date.is_not(None)),
    postgresql_where=sa.and_(
        activities.c.done == sa.false(), activities.c.follow_up_date.is_not(None)
    ),
)
