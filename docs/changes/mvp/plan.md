# Plan: building the Accountable MVP

This plan builds what `docs/intent.md` asks for, the way `docs/spec.md` describes it, with mockup 3 ("Cockpit") as the design. References like B4 or SC5 point to the spec's requirements and the intent's success criteria. No code has been written yet.

**Before Phase 2 starts, spec concerns 1–3 need an answer:**
1. Should the Won and Lost columns show only the last 90 days?
2. What should the funnel measure?
3. What happens when a deal moves back out of Won or Lost?

Until they're answered, the plan assumes the spec's proposals. The work they affect is kept in a few places, so that a different answer changes little.

## 1. Files that change

`README.md` stays as it is. Everything else listed here is new, unless marked *(changes)*.

### Repo root

| File | Purpose |
|---|---|
| `package.json` | npm workspaces (`frontend`), with the scripts `dev`, `test`, `seed`, `postinstall` (`uv sync`) and `e2e` |
| `package-lock.json` | Locked npm dependencies |
| `pyproject.toml`, `uv.lock` | The Python project: FastAPI, Uvicorn, SQLAlchemy, Alembic, Pydantic, Faker, and for testing pytest and httpx |
| `.gitignore` *(changes)* | Ignores `data/`, `node_modules/`, `.venv/`, test reports and Playwright output |
| `playwright.config.ts` | Uses installed Chrome (`channel: 'chrome'`). Starts the app on its own ports with a temporary database and a fixed "today". |
| `docs/STATUS.md` *(changes)* | How to set up and run the app, plus progress after each phase |

### Backend: `backend/`

| File | Purpose |
|---|---|
| `backend/__init__.py`, `backend/app/__init__.py` | Make the folders Python packages |
| `app/main.py` | The FastAPI app. Mounts the routers under `/api`. On startup, runs the migrations and loads the sample data if the database is empty. |
| `app/config.py` | `DATABASE_URL`, plus `ACCOUNTABLE_TODAY`, a date override that only tests use |
| `app/db.py` | The engine, the SQLite pragmas (foreign keys, WAL), a transaction helper and the `get_conn` dependency |
| `app/context.py` | `get_context()` and `context.today()`: one place for "today" now and for "the current user" later |
| `app/tables.py` | SQLAlchemy Core tables: `organizations`, `contacts`, `deals`, `activities`, with their indexes and constraints |
| `app/schemas.py` | Pydantic models for requests and responses, and the shared error shape |
| `app/stages.py` | The stage order, the usual probabilities, which stages are open or closed, and the late-deal rule |
| `app/repos/organizations.py`, `contacts.py`, `deals.py`, `activities.py` | Queries only: list with search, sort and paging; get; insert; update; delete |
| `app/services/records.py` | Creating and updating records, required fields, and the default probability (B1, B2) |
| `app/services/deals.py` | Moving a deal: stage change, position, probability, close date, turning the contact into a customer, and the timeline entries (B2–B4, B14) |
| `app/services/deletes.py` | What a delete will affect, and the delete itself (B10–B13) |
| `app/services/timelines.py` | Timelines for contacts, deals and organizations, paged by cursor (B7, B8) |
| `app/services/pipeline.py` | Board data and totals (B6, Concern 1) |
| `app/services/dashboard.py` | Every dashboard figure in one response, including the funnel from stage history (Concern 2) and the follow-ups (B9) |
| `app/routers/organizations.py`, `contacts.py`, `deals.py`, `activities.py`, `pipeline.py`, `dashboard.py`, `search.py` | The HTTP layer only. `search.py` serves the top bar's "Search everything". |
| `app/seed.py` | The sample data (fixed random seed, dates worked out from today), with `--reset` and `--scale` |
| `backend/migrations/` (`env.py`, `script.py.mako`, `versions/0001_initial.py`), `alembic.ini` | Alembic setup and the first migration |
| `backend/tests/conftest.py` | A temporary database for each test, a fixed today, the API client and small helpers for building records |
| `backend/tests/test_*.py` | The backend unit tests listed in §4 |

### Frontend: `frontend/`

| File | Purpose |
|---|---|
| `package.json`, `vite.config.ts`, `tsconfig*.json`, `index.html` | The Vite, React and TypeScript app. In development, `/api` goes to the backend. |
| `src/main.tsx`, `src/App.tsx`, `src/router.tsx` | Start-up, providers (TanStack Query, toasts, tooltips) and the routes |
| `src/styles/tokens.css`, `src/styles/global.css` | Brand colours and type as Tailwind v4 theme tokens. Fonts come from `@fontsource`. |
| `src/lib/format.ts` | Money (`$12,500`, `$31k`, with "USD" where needed), dates, and relative times |
| `src/lib/stages.ts` | The stages, their colours, the usual probabilities and the late rule, matching the backend |
| `src/lib/position.ts` | Where a dropped card goes, and the board totals worked out in the browser for instant updates |
| `src/lib/shortcuts.ts` | The keyboard shortcuts: `/`, `N`, `Ctrl/⌘+Enter`, `Esc`, `G` then a letter, and `?` |
| `src/api/client.ts`, `src/api/types.ts`, `src/api/hooks.ts` | A typed fetch client, the shared error shape, and TanStack Query hooks with the right data reloaded after each change |
| `src/components/layout/` (`Rail.tsx`, `TopBar.tsx`, `SummaryBand.tsx`, `AppShell.tsx`) | The Cockpit page frame |
| `src/components/DataTable.tsx` | The shared table: search, sorting and paging done on the server, kept in the URL, with a row menu |
| `src/components/RecordDialog.tsx`, `src/components/forms/` (`OrganizationForm`, `ContactForm`, `DealForm`, `ActivityForm`) | Add and edit dialogs, using React Hook Form and Zod |
| `src/components/ConfirmDelete.tsx` | The delete dialog, with the counts of what will happen (B13) |
| `src/components/Timeline.tsx` | The timeline entries, edit, delete, mark done, and loading more as you scroll |
| `src/components/ComboBox.tsx`, `Badge.tsx`, `Money.tsx`, `EmptyState.tsx`, `ShortcutsDialog.tsx`, `GlobalSearch.tsx` | Shared pieces |
| `src/routes/dashboard/` (`Dashboard.tsx`, `RevenueChart.tsx`, `Funnel.tsx`, `WonLostChart.tsx`, `OpenByStage.tsx`, `FollowUps.tsx`, `RecentActivity.tsx`) | The dashboard (spec §4.4) |
| `src/routes/pipeline/` (`Board.tsx`, `Column.tsx`, `DealCard.tsx`, `QuickFilters.tsx`) | The board, using dnd-kit (spec §4.5) |
| `src/routes/organizations/`, `src/routes/contacts/`, `src/routes/deals/` (`List.tsx`, `Detail.tsx` each) | The tables and the record pages |
| `src/**/*.test.ts(x)`, `src/test/setup.ts` | The frontend unit tests listed in §4 |

### End-to-end tests: `e2e/`

| File | Purpose |
|---|---|
| `e2e/fixtures.ts` | Fails a test on any console error or warning. Resets the database before each file. Has helpers for dragging with the mouse and the keyboard. |
| `e2e/*.spec.ts` | The end-to-end tests listed in §4 |

## 2. Order of work

Each phase ends with its tests passing under `npm test`, a commit, and a line in `docs/STATUS.md`. The backend comes before the screens, so every screen is built against a real, tested API.

### Phase 0: Skeleton and test harness
1. Set up the root `package.json` with workspaces, `pyproject.toml`, the Vite app and a FastAPI app with `/api/health`.
2. Set up `npm run dev` with `concurrently`, and `postinstall` running `uv sync`.
3. Wire up the three test runners, each with one placeholder test, and make `npm test` run them in order, every suite even when one fails, and exit non-zero if any failed. Playwright starts the app on its own ports with a temporary database.
4. Check on Mac, and in CI or a Windows machine if one is available, that the scripts don't depend on the shell.

**Done when** `npm install && npm run dev` serves a blank page that calls `/api/health`, and `npm test` passes.

### Phase 1: Data layer
1. Write `tables.py` and the first Alembic migration: foreign keys with SET NULL or CASCADE, the check that an activity has a contact or a deal, and the indexes from spec §4.1.
2. Write `db.py`, `context.py` (with `today()`) and `stages.py`.
3. Write the repos, with case-insensitive search, sorting by allowed columns only, and paging that returns `{items, total}`.

**Done when** the repo tests pass on a fresh database and nothing depends on SQLite, apart from the pragmas.

### Phase 2: Business rules and API (needs concerns 1–3 settled)
1. Write the record services and the routers for organizations, contacts, deals and activities: required fields, the shared error shape, and refusing to change system entries (R1–R6).
2. Write `services/deals.py` for moving a deal: position, stage-change entry, probability, close date on Won or Lost, turning the contact into a customer on Won, and moving back out of Won or Lost (B1–B4, B14, Concern 3). Everything in a move happens in one transaction.
3. Write `services/deletes.py`: the delete-impact endpoints and the deletes, with counts that match exactly (B10–B13).
4. Write `services/timelines.py`: timelines for contacts, deals and organizations, without duplicates, paged by cursor (B7, B8).
5. Write `services/pipeline.py`: open totals, Won and Lost from the last 90 days with the count of the rest (B6, Concern 1).
6. Write `services/dashboard.py`: the monthly figures for the last 12 months, the win rate, the funnel from stage history (Concern 2), open value by stage, follow-ups (B9) and recent activity.
7. Write `search.py` for the top bar.

**Done when** every business-rule test in §4 passes.

### Phase 3: Sample data
1. Write `seed.py`, following spec §4.7:
   - The data comes from a fixed random seed, with dates worked out from today.
   - Every stage and every status appears, and every one of the last 12 months has a won deal.
   - Some deals are late, and some follow-ups are overdue or due soon.
   - Each deal's stage history matches the path it took.
2. Load the sample data on first start. Make `npm run seed` reset to it.
3. Write the `--scale` option: 5,000 contacts, 2,000 deals and 20,000 activities.

**Done when** the seed tests pass and every dashboard figure from the API is non-zero and believable.

### Phase 4: Frontend foundation
1. Set up the brand tokens, the `@fontsource` fonts and the Tailwind theme.
2. Build the app frame: the icon rail, the top bar and the summary band.
3. Set up the routes, the API client and hooks, the toasts, and the formatting and stage helpers.
4. Add the keyboard shortcuts and the shortcuts dialog (S7).

**Done when** every section can be reached from the rail and with `G` shortcuts, with placeholder content and no console errors.

### Phase 5: Tables, forms and record pages
1. Build `DataTable`, the add and edit dialogs and the delete confirmation. Use them for organizations, contacts (with the status filter) and deals (with late deals shown).
2. Build the record pages, with links to related records and a timeline (S4, B8).
3. Add Log activity on contact and deal pages, with edit, delete and mark done on the timeline.
4. Connect the top-bar search: on table pages it filters the table; elsewhere it jumps to a record.
5. Add empty states, and errors shown next to their fields (S8, S9).

**Done when** the end-to-end tests for SC2, SC3, SC5 and SC8 pass.

### Phase 6: Pipeline board
1. Build the board with dnd-kit: sortable within a column and across columns, with keyboard dragging.
2. Show each move at once, with totals worked out in the browser, then confirm it with the server, or put the card back if that fails.
3. Add the summary band with the arrow-shaped stage summaries, the quick filters, adding a deal from a column, late badges, and the Won and Lost columns showing the last 90 days.

**Done when** the end-to-end tests for SC4 pass, including card positions surviving a reload.

### Phase 7: Dashboard
1. Build the summary band: the greeting, the figures, and the revenue line chart in Recharts.
2. Build the funnel, the won-and-lost chart above and below one line, open value by stage, the follow-ups table with Done, and recent activity.
3. Add a hover tooltip and a table view to every chart. Make sure the right dashboard data reloads after any change elsewhere.

**Done when** the end-to-end tests for SC1, SC6 and SC7 pass, and the dashboard matches `docs/mockups/3-cockpit/dashboard.png` by eye.

### Phase 8: Speed, polish and sign-off
1. Load the full-size data with `--scale` and check the API response times from N4. Profile and add indexes where needed. Check the board and the tables in the browser for lag.
2. Do an accessibility pass: contrast, focus rings, labels on the icon rail, and keyboard use.
3. Walk through every section and action in Chrome by hand (SC9, SC10), compare each screen with the mockup, and confirm the console is clean.
4. Write the final `docs/STATUS.md`: how to set up and run the app, what's done, and any known gaps.

## 3. Risks

| Risk | Impact | Mitigation |
|---|---|---|
| Spec concerns 1–3 are still undecided | Rework in the board, the funnel and the move rules | Ask before Phase 2. Each one lives in a single service function (`pipeline`, `dashboard.funnel`, `deals.move`), with its own tests. |
| Drag and drop across columns, with positions saved and instant updates, is the hardest part of the UI | Cards jump, end up in the wrong order, or the totals drift | Put the position maths in one tested function (`lib/position.ts`). The server's response is final. Renumber positions when they get too close (spec §4.1). End-to-end tests drag with both the mouse and the keyboard, then reload. |
| Dashboard figures depend on "today" | Tests fail at month ends, or break months from now | All date logic goes through `context.today()`. Tests set a fixed `ACCOUNTABLE_TODAY`. The sample data is dated from today. |
| Speed at 5,000 / 2,000 / 20,000 records | The organization timeline and the dashboard totals are the slowest queries | Index them from the start (spec §4.1). One query per dashboard panel, done in the database. A speed test runs against the full-size data. Tables and timelines are paged. |
| SQLite now, Postgres later | Hidden SQLite habits make the move to Supabase harder | Use only SQLAlchemy Core and Alembic. Use `lower()` and `LIKE` for search. Avoid SQLite-only SQL. Optionally run the backend tests against Postgres in Docker in Phase 8. |
| Running on Mac, Linux and Windows | Scripts break on Windows: paths, `&&`, environment variables | All commands are npm scripts using `concurrently` and `cross-env`. File paths are built with `pathlib`. Phase 0 checks this. |
| The one-command start still needs Node.js and uv installed | A non-technical user gets stuck | Two clear setup lines in `docs/STATUS.md`, and `postinstall` runs `uv sync` (Concern 7). |
| Recharts can't draw the trapezoid funnel, or the bars above and below one line, exactly as in the mockup | The dashboard falls short of SC7 | Recharts' `FunnelChart` and bar charts with negative values can come close. If they don't, draw those two charts as small SVG components using the same scales and tooltip. |
| End-to-end tests depend on installed Chrome | `npm test` fails on a machine without it | The setup notes in `docs/STATUS.md` say Chrome is needed. Playwright reports a missing Chrome clearly. |
| The extras from the mockup (quick filters, global search) grow the scope | Time goes beyond the MVP | Build them last in their phases. They can be dropped without affecting anything else (Concern 11). |

## 4. Proof

`npm test` runs every test below and fails if any fails. Every test uses its own database and a fixed today, 2026-12-07. Passing tests aren't enough on their own: SC9 and SC10 also need the walk-through by hand in Phase 8.

### Backend unit tests (pytest)

| File | Checks |
|---|---|
| `test_records.py` | Each record can be created with only its required fields. A missing or blank name, stage or value is refused with 422 and a message for that field. Emails and websites are checked loosely. A new contact is a lead by default. An activity needs a contact or a deal (R1–R6). |
| `test_list_queries.py` | Search is case-insensitive and finds partial names. Every sortable column sorts both ways. Paging totals are right. The contact status filter works together with search. `late=true` returns only open deals whose close date has passed. |
| `test_stage_rules.py` | A new deal gets its stage's probability. A probability typed by hand is kept until the stage changes, then replaced (B1, B2). |
| `test_move.py` | A move adds exactly one "Moved from X to Y" entry (B3). Won and Lost set the close date to today. Won turns a lead into a customer with one "Became a customer" entry, and a contact who is already a customer gets no second entry. A deal without a contact still moves to Won (B4). Moving back out of Won or Lost follows Concern 3. The position sits between its neighbours, positions get renumbered when they're too close, and the order survives reading it back (B14). |
| `test_deletes.py` | Deleting an organization keeps its contacts and deals, unlinked. Deleting a contact keeps their deals, deletes the activities linked only to them, and keeps the ones also linked to a deal. Deleting a deal deletes all its activities and stage entries. In every case the delete-impact counts match what was actually deleted or unlinked (B10–B13). |
| `test_activities.py` | An activity logged on a deal links to its main contact (B7). System entries can't be edited or deleted (409). Mark done works. |
| `test_timelines.py` | Entries come newest first. A contact's timeline includes deal activities linked to them. An organization's timeline combines its contacts' and deals' entries without duplicates. Cursor paging is stable (B8). |
| `test_pipeline.py` | Open totals and expected revenue (value × probability) leave out Won and Lost. Column totals are right. Won and Lost show only the last 90 days, plus the right "more" count (B6, Concern 1). |
| `test_dashboard.py` | On hand-built data, check: the revenue and number of deals won each month for the 12 months ending this month, deals lost each month, the win rate, the funnel values from stage history (Concern 2), open value by stage, overdue and upcoming follow-ups including the edges (today, today + 7, done), and recent activity including system entries. Marking a deal won, or adding a follow-up, changes the figures (SC6). |
| `test_search.py` | Global search finds organizations, contacts and deals, and caps the number of results. |
| `test_seed.py` | The seed always gives the same data. Every stage and status appears. Every one of the last 12 months has a won deal. Some deals are late, and some follow-ups are overdue or due soon. Stage history matches each deal's stage. `--reset` puts the data back to the sample. |
| `test_persistence.py` | A change is still there after the app restarts on the same database file (N2). |
| `test_performance.py` | With the `--scale` data, check the N4 limits: table page and search under 200 ms, dashboard under 300 ms, board under 500 ms. These are marked `slow`, and they run in `npm test`. |

### Frontend unit tests (Vitest)

| File | Checks |
|---|---|
| `lib/format.test.ts` | Money formatting (full, compact, with "USD"), dates within this year and other years, and relative times. |
| `lib/stages.test.ts` | Stage order, colours and usual probabilities. The late rule (open and past the close date, never Won or Lost). |
| `lib/position.test.ts` | Where a card goes when dropped at the top, middle or bottom of a column, or into an empty one. The board and column totals after a move, worked out in the browser. Putting the card back on failure. |
| `lib/shortcuts.test.ts` | Each shortcut fires the right action. Single-key shortcuts are ignored while typing in a field. `Esc` closes the top dialog only. |
| `components/DataTable.test.tsx` | Search waits before filtering. Clicking a heading sorts, and clicking again reverses. The search, sort and page are kept in the URL. The empty state shows. |
| `components/forms/*.test.tsx` | Required fields are marked and checked. `Ctrl/⌘+Enter` saves. Picking a contact suggests their organization. |
| `components/ConfirmDelete.test.tsx` | The dialog shows the counts from the API, in plain words, for each kind of record. |
| `components/Timeline.test.tsx` | Each kind of entry has its icon. System entries have no edit or delete. The follow-up chip and Mark done show. |
| `routes/dashboard/*.test.tsx` | Each panel shows its API figures, overdue follow-ups are flagged, and each chart has its table view. |

### End-to-end tests (Playwright, installed Chrome)

Every test fails if the browser console shows an error or warning (N5).

| File | Covers | What it does |
|---|---|---|
| `start.spec.ts` | SC1 | Opens the app at `/` and lands on the dashboard. Visits every section and finds sample data on each. Checks that the fonts load without an internet connection. |
| `organizations.spec.ts` | SC2, SC3 | Adds an organization with only its name, searches for it, sorts, edits it and reloads. Its page lists its contacts, its deals and a combined timeline. Deleting it shows the counts, and its contacts and deals are still there afterwards, without an organization. |
| `contacts.spec.ts` | SC2, SC3 | Adds a lead with only a name. Filters by each status. Edits, then reloads. Deleting a contact keeps their deals without a main contact. |
| `deals.spec.ts` | SC2, SC4 | Adds a deal with a name, stage and value. Late deals are flagged in the table. Edits the stage in the form and checks the probability changes. Deleting a deal removes its activities from the contact's timeline. |
| `persistence.spec.ts` | SC2 | Makes changes, restarts the backend, and finds them still there. Runs `npm run seed` and finds the sample data back. |
| `pipeline.spec.ts` | SC4 | Drags a card to another column with the mouse. The stage, the probability, the column totals and the board totals change at once, and the deals table agrees. Drops a card in the middle of its own column, reloads, and the order is kept. Moves a card with the keyboard. Adds a deal from a column's "+". Late cards show the badge. Dropping on Won sets the close date to today and makes the contact a customer, which shows on their page. Dropping on Lost sets the close date. |
| `activities.spec.ts` | SC5 | Logs a call with a follow-up on a deal. It appears on the deal's, the contact's and the organization's timelines, newest first. A stage change appears as an entry. The follow-up shows on the dashboard as upcoming, an overdue one shows as overdue, and marking it done removes it. Edits and deletes an activity. |
| `dashboard.spec.ts` | SC6, SC7 | Compares the dashboard figures with figures from the API. Wins a deal on the board, returns to the dashboard, and checks that revenue won this month, the win rate and recent activity have changed. Checks that the line chart, the bar chart and the funnel are drawn, and that tooltips work. |
| `keyboard.spec.ts` | SC8 | Uses `/` to focus search, `N` to open the add form, `Ctrl/⌘+Enter` to save and `Esc` to close. Uses `G` then a letter to move between sections, and `?` to open the shortcuts. |
| `visual.spec.ts` | SC7 | Takes screenshots of the dashboard and the board and compares them with the saved ones, with some tolerance. It catches unintended layout changes; it doesn't judge whether the design is good. |

### Checked by hand (Phase 8)

These are SC9 and SC10:
- Walk through every section and action as a salesperson would, in Chrome, on the sample data and on the full-size data.
- Compare each screen with the mockup by eye, and confirm the console is clean.
- Record the result and the date in `docs/STATUS.md`.
