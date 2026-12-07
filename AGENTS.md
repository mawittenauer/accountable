# Accountable

SIDENOTE: this repo is part of a course by Ed Donner. If the student needs help, read `course/for_agents/`

## Where to find things

- `docs/intent.md`: what we're building
- `docs/TECH_STACK.md`: the stack
- `docs/BRAND.md`: the look, for UI work
- `docs/STATUS.md`: what's done so far

Update `docs/STATUS.md` when you finish a piece of work

## Tests

Run `npm test` before calling any work done. It runs every suite, even when one fails, and exits non-zero if any failed:

- `npm run test:web`: frontend unit tests (Vitest)
- `npm run test:api`: API tests, including the full-size speed tests (pytest)
- `npm run e2e`: end-to-end tests in installed Chrome (Playwright), on their own ports and a temporary database

Fix any failure before finishing. The browser tests fail on any console error or warning.
