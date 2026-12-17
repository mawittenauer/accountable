# Spec: Accountable

This spec describes Accountable as it stands today: what it does, and how it is built. It is the authority on the product. Each change has its own intent and plan in `docs/changes/<branch name>/`, and a change that alters the product updates this spec as part of the change, so the spec always matches the code.

It follows `docs/TECH_STACK.md` and the brand in `docs/BRAND.md`. The design is mockup 3, "Cockpit" (`docs/mockups/3-cockpit/`), described in §4.

## Problem

A small business keeps track of its customers and sales in spreadsheets, inboxes and people's heads. Nobody can see at a glance which companies we deal with, who our contacts are, what's in the sales pipeline, what happened last with a customer or what needs doing next.

## 1. The product

Accountable is a business management system: a sales CRM that will grow into a full Business OS, including ERP. Today it is a complete sales CRM for one salesperson, running on their own computer in place of their spreadsheets. It does the everyday CRM essentials well, and it is meant to feel sharp, modern and professional. No other systems are involved.

It has five sections:

- **Dashboard**, the landing page: how sales are going at a glance (§4.4).
- **Organizations**: the companies we do business with, each with its contacts, deals and a combined timeline.
- **Contacts**: the people we deal with, including leads and customers, filtered by status, each with their organization, deals and timeline.
- **Deals**: the potential sales, with stage, value and close date. Late deals stand out.
- **Pipeline**: the deals as cards on a board, one column per stage, moved by dragging (§4.5).

It comes with realistic sample data, so every screen looks alive on first start (§4.7). It has a light mode, the default, and a dark mode, switched from any page (S11). It is for laptop and desktop screens.

**Not in the product today:** sign-in, user accounts or several users; following the device's own light or dark setting; a phone layout; AI features; email, calendar or phone integrations; currencies other than US dollars; reports beyond the dashboard; tags or custom fields; changing the pipeline stages; importing or exporting data.

## 2. Requirements

Requirements are numbered so that tests and changes can refer to them.

### 2.1 Records

| ID | Requirement |
|---|---|
| R1 | **Organization:** name (required), website, industry and notes. |
| R2 | **Contact:** name (required), email, phone, job title, organization (optional), and a status of `lead`, `qualified` or `customer`. A new contact is a lead unless you choose another status. A lead is a contact with the lead status; there is no separate list of leads. |
| R3 | **Deal:** name, stage and value in USD, all required, with the value from 0 to 1,000,000,000. Also its organization and main contact (both optional), its probability (0–100, whole numbers), its expected or actual close date, and its position in its column. The stages are New, Qualified, Proposal, Negotiation, Won and Lost. |
| R4 | **Activity:** type (`note`, `call` or `email`), description and date and time it happened (all required). It is linked to a contact, a deal or both, and at least one is required. It can also have a follow-up date and a done flag. |
| R5 | **System entries:** stage changes ("Moved from Proposal to Negotiation") and status changes ("Became a customer") are timeline entries made by the app. They can't be edited or deleted, and they never have a follow-up. |
| R6 | Emails and websites are checked loosely: they must look like an email or a web address when filled in. Names are trimmed and can't be blank. |

### 2.2 Business rules

| ID | Rule |
|---|---|
| B1 | **Usual stage probabilities:** New 10, Qualified 20, Proposal 40, Negotiation 60, Won 100, Lost 0. A new deal starts with its stage's probability. |
| B2 | When a deal's stage changes, from the board or from a form, its probability becomes the new stage's usual one. Editing the probability alone keeps what you typed until the next stage change. |
| B3 | Every stage change adds a system entry to the deal's timeline, inside the same database transaction. |
| B4 | **Moving to Won or Lost:** the deal's close date becomes today. **Moving to Won:** if the deal has a main contact who is not yet a customer, they become one, and a "Became a customer" entry is added to their timeline. |
| B4a | **Moving out of Won or Lost:** the deal takes the new stage's probability. Its close date stays as it was, and can be edited. A contact who became a customer stays a customer. A stage-change entry is still added. |
| B5 | **Late deal:** a deal that is still open (not Won or Lost) and whose close date is before today. It is shown as late in the table, on its card and on its own page. |
| B6 | **Expected revenue** of an open deal = value × probability ÷ 100. Board and column totals include open deals only. Won and Lost columns show a count and their own total, kept apart from the open figures. |
| B7 | **Logging an activity on a deal** links it to the deal's main contact at that moment, if the deal has one. If the main contact changes later, earlier activities stay with the old contact. An activity logged on a contact is linked to a deal only if you pick one. |
| B8 | **Timelines** list entries newest first. A contact's timeline shows the activities linked to them, plus their system entries. A deal's timeline shows the activities linked to it, plus its stage changes. An organization's timeline shows every entry from its current contacts and deals, with duplicates removed. |
| B9 | **Follow-ups:** an activity with a follow-up date that isn't done yet. It is *overdue* when the date is before today, and *upcoming* when it falls between today and today + 7 days. Follow-ups show on the dashboard until marked done. |
| B10 | **Deleting an organization:** its contacts and deals are kept, with no organization. |
| B11 | **Deleting a contact:** their deals are kept, with no main contact. Activities linked only to that contact are deleted. Activities that are also linked to a deal are kept, with no contact. |
| B12 | **Deleting a deal:** every activity linked to it is deleted, including those also linked to a contact, and its stage-change entries go with it. |
| B13 | Before any delete, the confirmation dialog states what will happen, with real counts. For example: "Delete Acme Ltd? Its 4 contacts and 2 deals will be kept without an organization." System entries are counted apart from activities and worded on their own. |
| B14 | **Position on the board:** dropping a card saves its stage and its place in the column. Its place is between the cards it was dropped between. The order survives a refresh. A new deal added in a column goes to the top. |
| B15 | **Today** is the server's date (`context.today()`), which the browser reads from `GET /api/context` so both agree. `ACCOUNTABLE_TODAY=YYYY-MM-DD` fixes it, for tests. |

### 2.3 Screens

| ID | Requirement |
|---|---|
| S1 | The app opens on the dashboard. An icon rail links to Dashboard, Pipeline, Deals, Organizations and Contacts. |
| S2 | The Organizations, Contacts and Deals tables each have a search box, columns sorted by clicking their headings (click again to reverse), an Add button, and Edit and Delete on each row. Clicking a row opens the record's page. |
| S3 | Contacts can be filtered by status (All, Lead, Qualified, Customer), and the filter works together with search. |
| S4 | **Record pages:** each shows the record's details with Edit and Delete, the records it's linked to (each one a link), and its timeline. An organization's page lists its contacts and deals. A contact's page shows their organization and their deals. A deal's page shows its organization and main contact. Contact and deal pages have a Log activity button. Activities can be edited, deleted and marked done from the timeline. |
| S5 | **The pipeline board** is described in §4.5. Dragging also works from the keyboard. |
| S6 | **The dashboard** is described in §4.4. Its figures reload after any change elsewhere. |
| S7 | **Keyboard:** `/` focuses the page's search box. `N` opens the add form for the current page. `Ctrl/⌘+Enter` saves the open form. `Esc` closes the open dialog. `G` then `D`, `P`, `L`, `O` or `C` goes to a section. `Shift+D` switches between light and dark mode. `?` lists the shortcuts. Single-key shortcuts are ignored while you're typing in a field. |
| S8 | Every save and delete shows a short confirmation, such as "Deal saved". Errors appear next to the field they're about. |
| S9 | Empty tables and searches with no results say so, in plain words, with a way forward. For example: "No contacts match 'smth'. Clear search". |
| S10 | **Search everything:** the top bar's search box filters the table on table pages. On the dashboard and the board it finds any organization, contact or deal and opens it. |
| S11 | **Light and dark mode:** a button at the bottom of the icon rail, and `Shift+D`, switch between light and dark mode on every page. Light mode is the default. The choice is remembered in the browser and applied before the page first appears, so a dark page never flashes light. Everything follows the mode: pages, panels, tables, forms, dialogs, menus, tooltips, toasts and charts. |

### 2.4 Non-functional requirements

| ID | Requirement |
|---|---|
| N1 | `npm run dev` starts everything on Mac, Linux and Windows. The app is at `http://localhost:5173` and needs no internet connection. A one-time setup comes first: install Node.js (24 or later) and uv, then `npm install`, which also runs `uv sync`. |
| N2 | Every change is written to SQLite before the API responds, so it is still there after a refresh or a restart. |
| N3 | `npm run seed` resets the database to the sample data. A new, empty database is filled with sample data on the first start. |
| N4 | **Speed** with 5,000 contacts, 2,000 deals and 20,000 activities: a table page or search result in under 200 ms, the dashboard in under 300 ms, and the board in under 500 ms, all measured at the API. A card drop updates the screen at once, before the server replies. |
| N5 | There are no errors or warnings in the browser console on any screen. |
| N6 | Text contrast is at least 4.5:1, or 3:1 for large text, in both light and dark mode. Everything can be reached and used from the keyboard. |
| N7 | **Built to grow:** sign-in, several users, Supabase Postgres and deployment to Render must not need a rewrite (§4.8). |

### 2.5 Design decisions

These settle questions the requirements leave open. They keep the numbers they had as the MVP's concerns, which `docs/changes/mvp/plan.md` refers to.

1. **Won and Lost columns at scale.** They show only deals closed in the last 90 days, with a count of the rest and a link to Deals. Open columns show every deal.
2. **What the funnel measures:** the value that has reached each stage over time, from stage history. For each deal created in the last 12 months, the funnel takes the furthest stage it reached: its current stage, or the stage it was in before it was lost. It counts the deal's value at that stage and every stage before it. Won deals count at every stage. Today's open value per stage is on the board and in Open by stage.
3. **Moving out of Won or Lost:** see B4a.
4. **A sixth stage colour.** The brand gives five colours but the pipeline has six stages, and Raspberry is kept for alerts. New: Cerulean. Qualified: Marigold. Proposal: Coral. Negotiation: Ocean `#0B5D74`. Won: Sea Green. Lost: Slate `#5B7680`. This bends the brand's "Sea Green, Marigold, Coral first" order so that Won reads as success.
5. **Contrast on Cerulean and Raspberry.** White on them fails 4.5:1, so brand colours are used for fills and large text, and small text and badges use Cerulean Deep `#0E7490` and Raspberry Deep `#C42D52`.
6. **Offline fonts.** The brand's Google Fonts are bundled through the `@fontsource` packages.
7. **One-time setup:** see N1. The Playwright browser check runs only for tests.
8. **Which activities an activity belongs to:** see B7 and B12.
9. **What "today" means:** see B15. Once deployed to Render, the browser will send its own date, without a rewrite.
10. **How money is shown.** One formatter, for example `$12,500`. A figure standing alone, such as a dashboard figure or a deal's value on its page, has "USD" after it. Tables say "Value (USD)" in the column heading.
11. **Extras from the mockup:** quick filters on the board (§4.5) and Search everything (S10).
12. **Dark mode colours.** The brand gives the dark surfaces: a `#04232E` page with black panels and cards. Text is Sea Mist. The deep shades that carry coloured text in light mode are too dark there, so dark mode uses light shades instead, as the brand asks. Ocean and Slate are too dark to see on black, so Negotiation and Lost get lighter versions. The summary band and the icon rail stay Midnight in both modes. Every value is in §4.6.
13. **Where the mode is kept.** In the browser's `localStorage`, under `accountable-theme` (`light` or `dark`), with no API or database change. Another browser starts in light mode. If storage can't be read, the app uses light mode with no error. A small script in `index.html` sets the mode on `<html>` before the app loads (S11).

## 3. Architecture

```
accountable/
  package.json            npm scripts; workspaces: frontend
  pyproject.toml, uv.lock Python project (backend)
  scripts/                test.mjs (npm test) and check.mjs (npm run check): run every step, then fail if any failed
  .github/workflows/ci.yml CI on every push: gitleaks, then npm run check
  lefthook.yml            git pre-commit hook (installed by npm install)
  .claude/hooks/          Claude Code hooks: protect-env.mjs, check-on-stop.mjs, reviewer-read-only.mjs
  .claude/agents/         Claude Code subagents: reviewer.md, ui-check.md
  .claude/skills/brand/   the brand skill (fonts, colours, tone)
  .mcp.json               the Playwright MCP server, for ui-check
  backend/
    app/
      main.py             FastAPI app, routers, error shape, startup (migrate + seed if empty)
      config.py           settings from env (DATABASE_URL, default sqlite:///data/accountable.db; ACCOUNTABLE_TODAY)
      context.py          context.today() and now(); the place for "current user" later
      db.py               engine, SQLite pragmas, transaction helper
      tables.py           SQLAlchemy Core Table definitions
      schemas.py          Pydantic request/response models
      stages.py           stage order, usual probabilities, open/closed, late rule
      repos/              one module per record: queries only
      services/           business rules (records, deal moves, deletes, timelines, pipeline, dashboard)
      routers/            HTTP layer only
      seed.py             sample data (deterministic, fixed seed)
    migrations/           Alembic
    tests/                pytest
  frontend/
    src/
      api/                typed fetch client + TanStack Query hooks
      routes/             one folder per section
      components/         shared UI (DataTable, RecordDialog, Timeline, ConfirmDelete, GlobalSearch, ThemeToggle…)
      lib/                format (money, dates), stages, position, shortcuts, theme (read, save and apply the mode)
      styles/             tokens.css (brand colours for both modes, the only place colours are set), global.css
    index.html            sets the saved mode before the app loads (decision 13)
  e2e/                    Playwright Test
  data/                   SQLite file (git-ignored)
```

### Libraries

| Need | Library |
|---|---|
| Backend | FastAPI, Uvicorn, SQLAlchemy 2 (Core), Alembic, Pydantic v2 |
| Routing and data fetching | React Router, TanStack Query |
| Tables | TanStack Table, with sorting, filtering and paging done on the server |
| Drag and drop | dnd-kit (`@dnd-kit/core`, `@dnd-kit/sortable`), including keyboard dragging |
| Charts | Recharts |
| Forms | React Hook Form + Zod |
| Dialogs, menus, tooltips | Radix UI primitives |
| Styling | Tailwind CSS v4, with the brand colours and fonts as theme tokens |
| Icons, toasts, dates | lucide-react, Sonner, date-fns |
| Fonts | `@fontsource/instrument-sans`, `@fontsource/instrument-serif`, `@fontsource/jetbrains-mono` |
| Running both processes, cross-platform scripts | `concurrently`, `cross-env` |
| Checks | Prettier; ESLint with `typescript-eslint`, `eslint-plugin-react-hooks` and `eslint-plugin-jsx-a11y`; ruff; ty; gitleaks; coverage from `@vitest/coverage-v8` and `pytest-cov`. TypeScript is pinned to 6.0, because `typescript-eslint` doesn't support TypeScript 7 yet. |

### Commands

| Command | What it does |
|---|---|
| `npm run dev` | Runs `uv run uvicorn backend.app.main:app --reload --port 8000` and the Vite dev server together. Vite passes `/api` requests on to port 8000. |
| `npm run seed` | Runs `uv run python -m backend.app.seed --reset`, which drops the data, runs the migrations and loads the sample data. |
| `uv run python -m backend.app.seed --scale` | Loads the full-size data (1,250 organizations, 5,000 contacts, 2,000 deals, 20,000 activities) for speed tests and demos. |
| `npm test` | Runs Vitest, then `uv run pytest`, then `playwright test`. It runs every suite even when one fails, then exits non-zero if any failed. Both unit suites fail below 80% coverage. Playwright starts the app itself, on its own ports, with a temporary database. |
| `npm run check` | Formatting (Prettier, `ruff format`), linting (ESLint, `ruff check`, both with a complexity limit of 15), types (`tsc`, `ty`), secrets (gitleaks over the history and the working tree, allowing the git-ignored `.env`), then `npm test`. Runs every step, then exits non-zero if any failed. |
| `npm run check:quick` | The same, without the end-to-end tests. |
| `npm run format` | Fixes the formatting, with Prettier and `ruff format`. |

Hooks:

- **git pre-commit** (lefthook, `lefthook.yml`, installed by `npm install`): formats the staged files with Prettier and `ruff format` and re-stages them, then runs ESLint and `ruff check` on the staged files, `tsc` and `ty`, and gitleaks over the staged changes. No tests, so it stays quick. `LEFTHOOK=0 git commit` skips it.
- **Claude Code Stop** (`.claude/hooks/check-on-stop.mjs`): runs `npm run check:quick` when the agent finishes a turn, and sends the failing steps back to fix. It blocks once; the next stop goes through, so it can't loop.
- **CI** (`.github/workflows/ci.yml`, GitHub Actions): on every push to any branch, one job, `check`. It scans the whole history and the tree with gitleaks first, then installs Node 26 and uv and runs `npm run check`, with the runner's own Google Chrome for the end-to-end tests. On CI, Playwright also writes an HTML report, uploaded with the test results when the run fails. No secrets.
- **Claude Code PreToolUse** (`.claude/hooks/protect-env.mjs`): blocks the file tools from editing any `.env`, and shell commands that write, move or delete one.
- **Reviewer's PreToolUse** (`.claude/hooks/reviewer-read-only.mjs`, set in `.claude/agents/reviewer.md`, so it runs only for the reviewer): lets the reviewer's shell run only commands that read, such as `git diff`, `git log`, `git show`, `git grep`, `grep`, `rg`, `cat` and `find`. It blocks every other command, redirects into a file (only `2>/dev/null` and `2>&1` are allowed), `$( )` and backticks, and flags that write or run something, such as `--output` and `find -exec`.

Subagents (`.claude/agents/`, loaded when Claude Code starts):

- **reviewer** (Sonnet): reviews a branch, commit or range against `docs/REVIEW.md` and reports Important findings and at most five nits. Tools: Read, Grep, Glob and the read-only Bash above. It changes nothing.
- **ui-check** (Sonnet): opens the running app at `http://localhost:5173` with the Playwright MCP server (`.mcp.json`), screenshots each page in light and dark mode into `.playwright-mcp/` (git-ignored), checks them against the brand skill and this spec, and reports what's broken or off-brand. Tools: Read, Grep, Glob and the Playwright browser tools. It doesn't change code, submit forms or start the app.

## 4. Design

### 4.1 Data model (SQLite now, Postgres later)

All the tables have `id` (integer primary key), `created_at` and `updated_at`. Money is stored in whole cents as an integer, dates as ISO `DATE`, and date-times as ISO `DATETIME` in UTC.

| Table | Columns | Indexes |
|---|---|---|
| `organizations` | name, website, industry, notes | `lower(name)` |
| `contacts` | name, email, phone, job_title, organization_id → organizations (SET NULL), status | `lower(name)`, organization_id, status |
| `deals` | name, organization_id (SET NULL), contact_id → contacts (SET NULL), stage, value_cents, probability, close_date, position (REAL) | stage+position, organization_id, contact_id, close_date |
| `activities` | kind (`note`/`call`/`email`/`stage_change`/`status_change`), description, occurred_at, contact_id (nullable), deal_id → deals (CASCADE), follow_up_date, done, meta (JSON: from/to stage) | contact_id+occurred_at, deal_id+occurred_at, occurred_at, follow_up_date where not done |

A check constraint makes sure every activity has a contact or a deal. The delete rules B10–B12 are written once, in the services. Foreign keys back them up, with `PRAGMA foreign_keys=ON` for SQLite. Search uses case-insensitive `LIKE` on indexed columns. That is fast enough at the target scale, and works the same way on Postgres (`ILIKE`).

Positions are fractional. A dropped card gets the midpoint of its neighbours' positions. If two neighbours end up closer than 1e-6 apart, the service renumbers that column in the same transaction.

### 4.2 API (`/api`, JSON)

| Method | Path | Notes |
|---|---|---|
| GET | `/organizations?q=&sort=&dir=&page=&page_size=` | Returns `{items, total}`. Pages are 50 rows by default, 200 at most. Rows include counts of contacts and deals. |
| POST, PATCH, DELETE | `/organizations[/{id}]` | |
| GET | `/organizations/{id}`, `/organizations/{id}/timeline?before=` | The timeline is paged by cursor, 50 entries at a time. |
| GET | `/organizations/{id}/delete-impact` | Returns the counts for the confirmation dialog (B13). The same endpoint exists for contacts and deals. |
| GET, POST, PATCH, DELETE | `/contacts…` | Same shape, plus `status=`. |
| GET, POST, PATCH, DELETE | `/deals…` | Same shape, plus `stage=` and `late=true`. |
| GET | `/pipeline` | Open deals grouped by stage, Won and Lost from the last 90 days with a count of the rest, and the totals. |
| POST | `/deals/{id}/move` | `{stage, before_id?, after_id?}`. Applies B2–B4a and B14, and returns the updated deal, any changed contact, and the new totals. |
| GET, POST, PATCH, DELETE | `/activities[/{id}]` | Activities are listed through timelines. System entries can't be changed or deleted (409). |
| PATCH | `/activities/{id}/done` | |
| GET | `/dashboard` | Returns every dashboard figure in one response (§4.4). |
| GET | `/search?q=&limit=` | Search everything (S10): organizations, contacts and deals, 5 of each by default, 20 at most. |
| GET | `/context` | Today's date, so the browser agrees with the server (B15). |
| GET | `/health` | `{status: "ok"}`. |

Errors use a single shape: `{error: {code, message, fields?}}`, including unknown paths (404) and methods (405). Validation errors are 422, with messages for each field. When the app runs for end-to-end tests (`ACCOUNTABLE_E2E=1`), `POST /_test/reset` also puts the sample data back.

### 4.3 Frontend structure

- **Layout (mockup 3).**
  - **Icon rail:** a fixed rail on the left, 72 px wide, on Midnight. The Sea Green "A" mark sits at the top, then one icon per section, with its name in a tooltip and as the accessible label. The active icon sits on a Sea Green tint and turns light Sea Green. At the bottom, a mode button (a moon in light mode, a sun in dark mode, labelled "Switch to dark mode" or "Switch to light mode") sits above the `?` that opens the shortcuts.
  - **Top bar:** the page title on the left. On the right, a search box ("Search everything", `/` to focus), Log activity and the page's main Add button.
  - **Summary band:** the dashboard and the board start with a Midnight band, rounded at 18 px, that holds the headline figures. Text on the band is white, or Sea Mist for labels. The band looks the same in both modes.
  - **Content:** the page background with rounded panels and no borders: `#F0F4F5` and white in light mode, `#04232E` and black in dark mode.
- **Routes:**
  - `/` dashboard
  - `/pipeline`
  - `/deals`, `/deals/:id`
  - `/organizations`, `/organizations/:id`
  - `/contacts`, `/contacts/:id`
  - anything else shows a Not found page
- **DataTable.** One shared component built on TanStack Table, with the search box, sortable headings, server-side paging (50 rows), an Add button and a row menu with Edit and Delete. Search waits 200 ms after you stop typing. The search, sort and page are kept in the URL, so they survive a refresh and the Back button.
- **RecordDialog.** One form dialog per kind of record, used both to add and to edit. Required fields are marked. A deal's organization and contact are picked from searchable combo boxes. Picking a contact suggests their organization.
- **Timeline.** A vertical list with an icon for each kind of entry (note, call, email, stage change, became a customer), a relative time with the exact time in a tooltip, and a follow-up chip on entries that have one. Each entry has its own Edit, Delete and Mark done actions; system entries have none. It loads more entries as you scroll.
- **Updating the screen.** A board drag, Mark done or delete changes the cached data straight away, and puts it back if the server fails, with a toast that explains. After any change, TanStack Query reloads the related data (`dashboard`, `pipeline`, the record's timeline).

### 4.4 Dashboard

See `docs/mockups/3-cockpit/dashboard.png`. Month-by-month figures cover the last 12 months, ending with the current month. From top to bottom:

1. **Summary band** (full width, Midnight):
   - **Left column (300 px):**
     - A greeting in Instrument Serif ("Good afternoon.") and today's date.
     - Open pipeline: value in USD, the number of open deals, and how many are late (in light Raspberry).
     - Expected revenue in USD.
     - Won this month in USD, and the win rate over the last 12 months: won ÷ (won + lost), by number of deals.
     - The figures are separated by faint Sea Mist lines.
   - **Right:** "Revenue won, last 12 months", a line chart of revenue won each month, ending this month. The line is light Sea Green `#5BE6C0`, with a Sea Green area fading out below it, the one gradient on the page. The current month is drawn dashed and labelled "to date". The peak month is labelled. Hovering shows the month, the value and the number of deals.
2. **A row of three panels:**
   - **Pipeline funnel** (4 of 12 columns): a true funnel of stacked trapezoids, one per stage from New to Won, each in its stage colour. Each one's width shows the value that reached the stage (decision 2). The stage name and number of deals are on the left; the value and its share of New are on the right.
   - **Deals won and lost** (5 columns): one chart with a shared baseline. Deals won each month are bars above the line in Sea Green, and deals lost are bars below it in Slate. The axis counts deals in both directions.
   - **Open by stage** (3 columns): one thin bar per open stage, in its colour, with the value in USD, and the total expected revenue underneath. Clicking it opens the board.
3. **A row of two panels:**
   - **Follow-ups** (7 columns): a compact table with Done checkbox, type icon, what to do, contact, deal and due date. Overdue rows come first, with the due date in Raspberry Deep ("7d overdue"), then the next 7 days. The panel header shows the counts ("3 overdue · 4 in the next 7 days").
   - **Recent activity** (5 columns): the last 12 timeline entries of every kind. Each has a type icon on a tint: Sea Green for stage changes, Marigold for "became a customer", neutral for notes, calls and emails. Each entry links to its record.

The charts follow the dataviz skill: one axis per chart, a recessive grid, a legend or direct labels so colour is never the only cue, a hover tooltip, and a Table view for screen readers. They take their colours (series, grid, axis text, tooltip) from the tokens, so they follow the mode.

### 4.5 Pipeline board

See `docs/mockups/3-cockpit/pipeline.png`.

- **Summary band** (Midnight): open pipeline and expected revenue in USD, the number of open deals with how many are late, and on the right a row of arrow-shaped stage summaries (stage, number of deals, value) from New to Negotiation. Won and Lost aren't counted.
- **Quick filters:** a row of chips under the band: All open deals, Late only (with its count), Closing this month and Over $50k. On the right, a hint explains dragging, including the keyboard. Filters narrow the cards shown; the totals always cover every open deal.
- **Columns.** Six panel-coloured columns side by side: four open-stage columns that share the width (at least 270 px each), then Won and Lost at 200 px. The page scrolls across on narrower screens.
  - The header is tinted in the stage colour (14%) with a dot, the name, the number of deals, the total in USD and the expected revenue. Open columns have a "+" to add a deal at that stage.
  - Won and Lost show deals closed in the last 90 days (decision 1), with "31 more in Deals" underneath.
- **Card (a compact row).**
  - First line: the deal name and its value in USD (in mono). Second line: the organization and the contact's initials, and the close date.
  - A thin probability meter in the stage colour, with the % beside it.
  - Won and Lost cards are shorter: name, value, organization and close date.
  - A late card gets a Raspberry "Late" badge, and its close date turns Raspberry Deep. It has no coloured edge border, which the brand rules out.
  - Clicking a card opens the deal.
- **Dragging.**
  - Uses dnd-kit, sortable within a column and across columns, with a pointer or the keyboard (Space to pick up, arrow keys to move, Space to drop).
  - A lifted card tilts slightly with a deeper shadow, and the spot where it will land shows as a tinted space in the column's colour.
  - When a card is dropped, the totals update at once from the cached data. Then `POST /deals/{id}/move` confirms the change, or puts the card back if it fails. Dropping a card back where it was, compared with the cards shown under a quick filter, changes nothing.
  - Dropping into Won or Lost also shows the new close date and any contact who became a customer.
- **Adding a deal.** The "+" in an open column opens the deal dialog at that stage. The new deal goes to the top of the column.

### 4.6 Visual design (brand)

Every colour is a token in `frontend/src/styles/tokens.css`, set once for light mode and once for dark mode (`<html data-theme="dark">`). The tokens are Tailwind theme colours named `--color-…` (so `bg-panel`, `text-ink`), and the stage colours are `--st-new` to `--st-lost`, built on them. Hover tints, outlines, the dialog overlay, shadows and the colours on the band are tokens too. Components, charts, toasts and inline styles use the tokens and never a colour of their own, so switching the mode changes one attribute. Light mode looks exactly as it did before dark mode was added.

| Token | Light | Dark | Use |
|---|---|---|---|
| `--bg` | `#F0F4F5` | `#04232E` | Page background |
| `--panel` | `#FFFFFF` | `#000000` | Panels, cards, columns, dialogs, menus, toasts. Radius 14 px. |
| `--panel-shadow` | `0 1px 2px rgb(7 59 76 / .06), 0 4px 16px rgb(7 59 76 / .05)` | none: panels stand apart from the page by their colour | Panels and cards |
| `--ink` | Midnight `#073B4C` | Sea Mist `#CDD8DB` (14.4:1 on black, 11.2:1 on the page) | Text |
| `--ink-muted` | `#4F6B75` (5.69:1) | `#8FA7AE` (8.3:1 on black, 6.5:1 on the page) | Secondary text |
| `--line` | Midnight at 8% | Sea Mist at 12% | Table rules, chart grid |
| `--sea-green` / its text shade | `#06D6A0` / `#037A5C` | `#06D6A0` / `#5BE6C0` | Main buttons (Midnight text in both modes), Won, positive figures / green text |
| `--marigold` / its text shade | `#FFC145` / `#8A5A00` | `#FFC145` / `#FFD37A` | Qualified, secondary highlights / amber text |
| `--coral` / its text shade | `#F78C6B` / `#A63D1C` | `#F78C6B` / `#FFAA8F` | Proposal / coral text |
| `--cerulean` / its text shade | `#118AB2` / `#0E7490` | `#118AB2` / `#5CC6E8` | New, links, info |
| `--raspberry` / its text shade | `#EF476F` / `#C42D52` | `#EF476F` / `#FF8FA9` | Late, overdue, deleting |
| `--ocean` | `#0B5D74` | `#6FB3C8`, a light, soft Ocean (9.0:1 on black), apart from Cerulean by its lightness | Negotiation |
| `--slate` | `#5B7680` | `#7D96A0` | Lost, neutral |
| `--band` | Midnight `#073B4C`, radius 18 px | the same | Summary band on the dashboard and the board; the icon rail |
| On the band | White figures, Sea Mist labels (70%), light Sea Green `#5BE6C0`, light Raspberry `#FF8FA9` | the same | Brand rule: lighten Sea Green and alerts on dark backgrounds |

Every text colour in dark mode is at least 4.5:1 on both black and the `#04232E` page (N6).

- **Type.**
  - Instrument Sans for everything. Page titles are 22/600, panel titles 15/600, body text 14/400 and table text 13.
  - Money, counts, dates in tables and IDs use JetBrains Mono, with figures of equal width so that columns line up.
  - Instrument Serif appears in one place only: the greeting at the top of the dashboard's summary band, such as "Good afternoon."
- **Shapes and controls.**
  - Panels and cards have no outlines and no single-edge borders. Panels are separated by space and a soft shadow.
  - The main button is Sea Green with Midnight text. Secondary buttons are the panel colour with an ink outline: Midnight at 15% in light mode, Sea Mist at 20% in dark mode. The destructive button is Raspberry Deep with white text in both modes.
  - Status badges are soft tints (the colour at 15%) with text in the colour's text shade: Lead in Cerulean, Qualified in Marigold, Customer in Sea Green.
  - Native controls (scrollbars, date pickers, checkboxes) follow the mode through `color-scheme`.
  - Tooltips and pressed chips are ink with panel-coloured text: Midnight and white in light mode, Sea Mist and black in dark mode.
  - Toasts are the panel colour with ink text, and Sonner's own theme follows the mode.
  - In dark mode, shadows don't show, so colour does their work. The dialog overlay is the page colour at 85%, which turns the black panels behind a dialog page-coloured, so the black dialog stands apart without an outline. Menus and search results open over black panels and dialogs, so they get a faint Sea Mist edge (14%).
- **Wording.**
  - Labels are short and plain, such as "Add deal", "Log activity", "Mark done" and "Delete contact?".
  - No exclamation marks.
  - Every money figure shows its currency (decision 10).
- **Screen size.** Designed for screens 1280–1920 px wide. The icon rail is the same at every width. There is no phone layout.

### 4.7 Sample data

The sample data is built from a fixed random seed, so it is the same after every reset. Dates are worked out from today, so it always looks current. No sample entry is later than now, so new entries always sort above it.

- **20 organizations** across SaaS, manufacturing, retail, healthcare, logistics, finance and hospitality.
- **80 contacts:** about 40% leads, 25% qualified and 35% customers. Six have no organization.
- **60 deals** at every stage:
  - 25 open, spread across New, Qualified, Proposal and Negotiation, with 5 running late
  - 20 won and 15 lost, spread across the past 12 months, with every month having at least one
  - Values from $2,000 to $150,000
  - Each deal has stage-change entries that match the path it took, so the funnel and the timelines look real.
- **About 300 activities**, a mix of notes, calls and emails:
  - 8 follow-ups overdue
  - 10 follow-ups due in the next 7 days
  - Some follow-ups already done
- `--scale` loads the full target size (1,250 / 5,000 / 2,000 / 20,000) the same way.

### 4.8 Growth path

- **Postgres.** Every query goes through SQLAlchemy Core, and the schema is managed with Alembic. Nothing depends on SQLite, apart from the pragmas set up in `db.py`. Moving to Supabase Postgres means changing `DATABASE_URL`.
- **Users and sign-in.** Handlers reach the database and the current context through FastAPI dependencies (`get_conn`, `get_context`). Adding sign-in means adding a user to that context and an `owner_id` column, without changing the routers. The API is already stateless and JSON-only.
- **"Today."** Every rule that needs today's date goes through `context.today()`. Later it can read the date sent by the browser (decision 9).
- **Deployment.** The frontend builds to static files, and the backend can serve them, which makes deploying to Render straightforward.

## 5. Testing

Every test uses its own database and a fixed today.

- **pytest (backend):**
  - Every business rule, B1–B15
  - Checks on required fields and ranges
  - The delete counts match what the deletes actually do
  - The dashboard figures, against hand-built data
  - Search, sorting and paging
  - The seed is deterministic and covers every stage, status and month
  - Changes survive a restart
  - A speed test against the full-size data, checking N4
- **Vitest (frontend):**
  - Money and date formatting
  - Detecting late deals
  - Working out a card's position on drop
  - Updating the board totals straight away
  - The keyboard shortcuts, including `Shift+D`
  - Reading, saving and applying the mode, including when storage can't be read
  - Tables, forms, delete dialogs, timelines and dashboard panels
- **Playwright (installed Chrome):**
  - Start-up, each section, activities and follow-ups, the board, the dashboard, persistence and keyboard use, end to end
  - Every test fails on any error or warning in the browser console
  - Tests drag cards with both the mouse and the keyboard
  - Tests check that changes survive a reload
  - A visual test compares the dashboard and the board with saved screenshots in `e2e/__screenshots__/`, in both light and dark mode. The light screenshots are unchanged by dark mode.
  - A mode test switches to dark mode with the button and with `Shift+D`, checks the page, a dialog and a toast are dark, reloads and checks dark mode is still on, then switches back
- **By hand:** before a change is called done, go through the sections and actions it touches in a real browser, in both modes, look at each screen and confirm the console is clean.
