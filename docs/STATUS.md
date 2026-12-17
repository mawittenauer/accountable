# Status

The MVP in `docs/changes/mvp/plan.md` is built: all nine phases (0–8) are done and every test passes.

## Set up and run

1. Install [Node.js](https://nodejs.org) (24 or later) and [uv](https://docs.astral.sh/uv/), then run `npm install` in this folder.
2. Run `npm run dev`, then open http://localhost:5173. Sample data loads on first start.

Other commands:

- `npm run seed` puts the sample data back. `uv run python -m backend.app.seed --scale` loads the full-size data (1,250 organizations, 5,000 contacts, 2,000 deals, 20,000 activities).
- `npm test` runs every suite (unit, API and browser tests), even after one fails, and exits non-zero if any failed. The browser tests need Google Chrome installed.
- `npm run check` runs formatting, linting, type and secret checks, then `npm test` with at least 80% unit test coverage. `npm run check:quick` leaves out the browser tests; `npm run format` fixes the formatting. The secret check needs [gitleaks](https://github.com/gitleaks/gitleaks) installed (`brew install gitleaks` on a Mac).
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

## Dark mode (`dark-mode` branch)

Built from `docs/changes/dark-mode/plan.md`, all five phases, with `npm run check` passing.

- **Tokens:** every colour now lives in `frontend/src/styles/tokens.css`, with light values and a `:root[data-theme='dark']` block. No hex, `rgb()` or `bg-white` is left elsewhere. Stage colours are `var(--st-…)`, and tints use `stageTint()`. ChartFrame's `dark` prop is now `onBand`.
- **Light mode unchanged:** checked pixel by pixel on every section and a dialog; the only change is the new button in the rail. The saved `dashboard.png` and `pipeline.png` are untouched.
- **Switching:** a moon/sun button above `?` in the rail and `Shift+D` (listed under `?`). The choice is kept in `localStorage` (`accountable-theme`), and an inline script in `index.html` applies it before the first paint. Toasts get Sonner's theme and token colours.
- **Settled in the build:** dark Negotiation is `#6FB3C8`. In dark mode, the dialog overlay is the page colour, not black, so a black dialog stands apart from the black panels behind it, and menus get a faint Sea Mist edge (spec §4.6).
- **Tests:** 124 frontend unit tests, 122 API tests and 31 browser tests, including `e2e/theme.spec.ts` and dark screenshots in the visual test. Screenshots of both screens in both modes are in `docs/changes/dark-mode/`.

## Known gaps

- Two stage colours from the brand palette are hard to tell apart for some colour-blind readers: Qualified (Marigold) and Proposal (Coral). Marigold is also light on white. They were kept because they are the spec's brand choice. Every chart makes up for it with direct labels, legends, gaps between marks and a Table view.
- The board shows every open deal. At full size that's over 1,000 cards; it stays smooth in Chrome, but a much bigger pipeline would need paging per column.
- The npm scripts use `concurrently` and `cross-env` so they should work on Windows, but they have only been run on macOS.
- The backend tests run on SQLite only. The optional run against Postgres from the plan's risks wasn't done.
- `e2e/__screenshots__/` holds the reference images for the visual test. After an intended design change, refresh them with `npx playwright test visual --update-snapshots=all`. The test allows a 2% difference, so it misses changes as small as the rail icons.

## Review of the `mvp` branch (2026-12-07)

A review against `docs/REVIEW.md` found these. `npm test` was failing when the review ran (2 Vitest tests, 1 Playwright test).

**Important (fixed):**
1. Sample activities on today's date got business-hours times (08:00–17:50 UTC), often later than now. New stage changes and activities sorted below them in Recent activity and on timelines, breaking "newest first" (SC5, SC6), and `e2e/dashboard.spec.ts` failed early in the UTC day. Fix: the seed pulls anything later than now back to just before it, keeping the order (`seed.generate(..., now=)`), with a test at several times of day.
2. Two Vitest tests (`Timeline.test.tsx`, `dashboard.test.tsx`) only passed on 2026-12-07 UTC: until `/context` answers, the app uses the browser's date. Fix: the test setup fixes the browser clock to the tests' today.

**Other (fixed):**
3. On the board, with a quick filter on, dropping a card back where it was moved it past the cards the filter hid. Fix: the "nothing changed" check compares with the cards shown (`sameNeighbours` in `lib/position.ts`, with a test).
4. Spec §3 and plan Phase 0 said `npm test` stops at the first failure; it runs every suite, as AGENTS.md says. Both documents updated.

**Nits (fixed):**
- This file said Node.js 22 or later; `docs/TECH_STACK.md` says 24 or later.
- Unknown paths (404) and methods (405) returned FastAPI's `{"detail": …}`, not the shared `{error: {code, message}}`.
- The contact delete dialog counted "Became a customer" entries as activities, and stage changes as activities kept. They are now counted apart and worded on their own.
- A value over $1bn got "Enter a value of 0 or more"; it now gets "Enter a value up to 1,000,000,000".

Spec concerns 1–3 were later written into `docs/spec.md` as design decisions 1–3 (2026-12-09).

## Review of the `dark-mode` branch (2026-12-13)

A review against `docs/REVIEW.md` found no Important findings. `npm run check` passed. The person made no corrections.

**Nits (open):**
1. The test that no stage uses Raspberry (decision 4) was dropped, and its replacement checks the exact `var(--st-…)` strings, which STANDARDS.md calls brittle.
2. `main.tsx` also applies the saved mode, which neither the plan nor decision 13 describes.
3. Spec §4.6 names tokens that don't exist in the code: `--panel-shadow` (it is `--shadow-panel`), and `--bg`, `--panel` and the rest without their `--color-` prefix.
4. Other open tabs keep the old mode until they reload. S11 doesn't say either way.

**Caught while building:** Vitest skips CSS, so a test can't read `tokens.css`. A scratch screenshot spec left in `e2e/` ran during `npm run check` and wrote a stray `undefined/` folder. A dark screenshot caught a hovered card until the mouse was moved away.

## Ideas for later

- Add deal form: a close date seems filled in even for a New deal; consider showing the close date box only when the stage is Won.
- Add deal form: label the name field "Deal name", so it isn't mistaken for the contact's name.
- Log activity: let the user move the deal to a new stage in the same form, leaving it where it is by default.

## History

- 2026-12-06: `docs/changes/mvp/intent.md` refined after an interview: delete behaviour, required fields, stage probabilities, Won/Lost rules, activity linking and timelines, dashboard range, scale, and extra success criteria.
- 2026-12-06: `docs/spec.md` written: requirements, design and brand tokens for the MVP, with open concerns listed at the top.
- 2026-12-06: Three design directions for the dashboard and pipeline in `docs/mockups/` (1-ledger, 2-horizon, 3-cockpit), each as HTML with a Playwright screenshot. Negotiation's stage colour in `docs/spec.md` changed to Ocean `#0B5D74`.
- 2026-12-06: Mockup 3, "Cockpit", chosen. `docs/spec.md` §4.3–4.6 now describe its layout, dashboard and pipeline.
- 2026-12-07: `docs/changes/mvp/plan.md` written: files that change, nine phases of work (0–8), risks, and the unit and end-to-end tests that prove it. Spec concerns 1–3 need answers before Phase 2.
- 2026-12-07: MVP built from `docs/changes/mvp/plan.md`, phases 0–8, with all unit, API and browser tests passing.
- 2026-12-07: Dashboard and pipeline compared with mockup 3 in Chrome and brought closer: funnel and won/lost chart heights, one-line follow-up rows, peak and to-date dots on the revenue chart, the pink late count on the board, the rail's pipeline icon, and the date without a comma. Late badges stay darker than the mockup for contrast.
- 2026-12-07: Branch review against `docs/REVIEW.md`: two failing-test bugs, one board bug, spec drift and four nits recorded above and fixed.
- 2026-12-09: Docs reorganized for future changes. The MVP's intent and plan moved to `docs/changes/mvp/`. `docs/spec.md` rewritten to describe the whole product as it stands, and is now the authority. `AGENTS.md` and `docs/REVIEW.md` updated to match. No code changed.
- 2026-12-09: `npm run check`, `npm run check:quick` and `npm run format` added: Prettier and ESLint (TypeScript, React Hooks and accessibility rules) for the frontend, ruff for the backend, a complexity limit of 15, tsc and ty, gitleaks, and 80% unit test coverage. TypeScript pinned to 6.0 for typescript-eslint. Fixed what they found: type errors and lint in the backend; complex form and timeline code split up; accessibility fixes (dialog focus and Ctrl/⌘+Enter moved to the dialog, the card's drag handle is now a button inside its list item, the time tooltip is a button). The drop maths moved from the board into `lib/position.ts`. New unit tests for every page, the board, search and shortcuts took frontend coverage from 57% to 87% of lines.
- 2026-12-09: Hooks added. A lefthook pre-commit hook formats the staged files, then runs lint, types and gitleaks (no tests). Claude Code hooks: a Stop hook runs `npm run check:quick` and sends failures back once; a PreToolUse hook blocks edits to `.env`. Each tested by hand (see spec §3).
- 2026-12-09: CI added (`.github/workflows/ci.yml`): on every push, gitleaks over the repo, then `npm run check` with the runner's Chrome; the Playwright report is uploaded on failure. Not yet run on GitHub.
- 2026-12-13: Dark mode built from `docs/changes/dark-mode/plan.md`: colours on tokens with light mode unchanged, dark values, the rail button, `Shift+D`, remembering the choice without a flash, and the end-to-end and screenshot tests. `docs/spec.md` §4.6 updated with the dark Negotiation colour, the overlay and the menu edge.
- 2026-12-13: Dark-mode review recorded above (four nits, open). Harness improved: `AGENTS.md` asks for docs to be checked against the code, and `docs/IMPROVE.md` now records each round's findings here.
- 2026-12-17: Two project subagents added in `.claude/agents/`, both on Sonnet: `reviewer` (reviews against `docs/REVIEW.md`, read-only, with a hook, `.claude/hooks/reviewer-read-only.mjs`, that allows only read-only shell commands) and `ui-check` (screenshots each page in both modes with the Playwright MCP server into `.playwright-mcp/` and checks them against the brand skill and the spec). The Playwright MCP server is set up at project scope in `.mcp.json`. The hook was tested by hand with 9 read commands (allowed) and 17 that write or run something (blocked). Not yet tried in a session: Claude Code loads new subagents when it starts.
- 2026-12-17: CI made quicker: `.github/workflows/ci.yml` runs `npm run check:quick`, so it leaves out the end-to-end tests, which took most of each run. The Playwright report upload and the CI-only HTML reporter in `playwright.config.ts` are gone. The end-to-end tests now run only in `npm run check` on your own computer, so run it before each merge. Not yet run on GitHub.
