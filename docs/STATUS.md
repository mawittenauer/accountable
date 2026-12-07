# Status

The MVP in `docs/plan.md` is built: all nine phases (0–8) are done and every test passes.

## Set up and run

1. Install [Node.js](https://nodejs.org) (22 or later) and [uv](https://docs.astral.sh/uv/), then run `npm install` in this folder.
2. Run `npm run dev`, then open http://localhost:5173. Sample data loads on first start.

Other commands:

- `npm run seed` puts the sample data back. `uv run python -m backend.app.seed --scale` loads the full-size data (1,250 organizations, 5,000 contacts, 2,000 deals, 20,000 activities).
- `npm test` runs every suite (unit, API and browser tests), even after one fails, and exits non-zero if any failed. The browser tests need Google Chrome installed.
- The data lives in `data/accountable.db`. `DATABASE_URL` points it elsewhere, and `ACCOUNTABLE_TODAY=YYYY-MM-DD` fixes the date the app treats as today.

## What's done

- **Phase 0, skeleton:** npm workspace, FastAPI backend, Vite + React frontend, one-command start, test harness.
- **Phase 1, data:** four tables in SQLAlchemy Core, an Alembic migration, and indexes for search, the board and timelines.
- **Phase 2, rules and API:** create, read, update and delete for every record, with search, sort and paging. Stage probabilities, moves, Won/Lost effects, delete impacts, timelines, pipeline, dashboard and global search. Spec concerns 1–3 were settled as proposed: Won and Lost show the last 90 days; the funnel shows the value reaching each stage; a deal moved out of Won or Lost takes the new stage's probability and keeps its close date.
- **Phase 3, sample data:** a fixed-seed generator dated from today, with `--reset` and `--scale`.
- **Phase 4, frontend base:** brand tokens and fonts (bundled, no internet needed), the rail, top bar, global search, keyboard shortcuts and API hooks.
- **Phase 5, tables and record pages:** organizations, contacts and deals, each with a table, a form and a detail page with a timeline. Delete dialogs say what will be kept or removed.
- **Phase 6, pipeline board:** drag with the mouse or the keyboard, totals that update before the server replies, positions that survive a reload, quick filters.
- **Phase 7, dashboard:** summary figures, revenue line, funnel, won/lost bars, open by stage, follow-ups (with Mark done) and recent activity. Every chart has a Table view.
- **Phase 8, sign-off:** at full size every API call is well inside its N4 limit (the dashboard takes about 15 ms) and every page loads in under half a second. Accessibility pass (control names, labels, contrast, focus rings, keyboard use) and a walk-through of every screen with the console clean.
- **Tests:** 62 frontend unit tests (Vitest), 118 API tests (pytest, including full-size speed tests) and 25 browser tests (Playwright), which run twice with no flaky results.

## Known gaps

- Two stage colours from the brand palette are hard to tell apart for some colour-blind readers: Qualified (Marigold) and Proposal (Coral). Marigold is also light on white. They were kept because they are the spec's brand choice. Every chart makes up for it with direct labels, legends, gaps between marks and a Table view.
- The board shows every open deal. At full size that's over 1,000 cards; it stays smooth in Chrome, but a much bigger pipeline would need paging per column.
- The npm scripts use `concurrently` and `cross-env` so they should work on Windows, but they have only been run on macOS.
- The backend tests run on SQLite only. The optional run against Postgres from the plan's risks wasn't done.
- In the sample data, some of today's activities have a time later than the current time of day.
- `e2e/__screenshots__/` holds the reference images for the visual test. After an intended design change, refresh them with `npx playwright test visual --update-snapshots=all`. The test allows a 2% difference, so it misses changes as small as the rail icons.

## History

- 2026-12-06: `docs/intent.md` refined after an interview: delete behaviour, required fields, stage probabilities, Won/Lost rules, activity linking and timelines, dashboard range, scale, and extra success criteria.
- 2026-12-06: `docs/spec.md` written: requirements, design and brand tokens for the MVP, with open concerns listed at the top.
- 2026-12-06: Three design directions for the dashboard and pipeline in `docs/mockups/` (1-ledger, 2-horizon, 3-cockpit), each as HTML with a Playwright screenshot. Negotiation's stage colour in `docs/spec.md` changed to Ocean `#0B5D74`.
- 2026-12-06: Mockup 3, "Cockpit", chosen. `docs/spec.md` §4.3–4.6 now describe its layout, dashboard and pipeline.
- 2026-12-07: `docs/plan.md` written: files that change, nine phases of work (0–8), risks, and the unit and end-to-end tests that prove it. Spec concerns 1–3 need answers before Phase 2.
- 2026-12-07: MVP built from `docs/plan.md`, phases 0–8, with all unit, API and browser tests passing.
- 2026-12-07: Dashboard and pipeline compared with mockup 3 in Chrome and brought closer: funnel and won/lost chart heights, one-line follow-up rows, peak and to-date dots on the revenue chart, the pink late count on the board, the rail's pipeline icon, and the date without a comma. Late badges stay darker than the mockup for contrast.
