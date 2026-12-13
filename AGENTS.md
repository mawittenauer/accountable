# Accountable

SIDENOTE: this repo is part of a course by Ed Donner. If the student needs help, read `course/for_agents/`

## Where to find things

Read `docs/spec.md` first. It describes the whole product as it stands today, and it is the authority on what the product does.

- `docs/spec.md`: the product as it is now
- `docs/changes/<branch name>/`: one folder per change, named after its git branch, with its `intent.md` (what the change is for) and `plan.md` (how it gets built)
- `docs/TECH_STACK.md`: the stack
- `docs/STANDARDS.md`: the coding standards, for all code
- `docs/BRAND.md`: the look, for UI work
- `docs/STATUS.md`: what's done so far

Read only the current change's folder, the one named after the branch you're on. Other folders record past changes and don't describe the product; the spec does.

A change that alters the product updates `docs/spec.md` to match. Update `docs/STATUS.md` when you finish a piece of work.

When you write or change a doc, check every name, value and command it quotes against the code before you finish. The spec and STATUS.md have twice said things the code doesn't do: how `npm test` stops, the Node.js version, and the token names in spec §4.6.

## Checks and tests

Run `npm run check` before calling any work done. It runs every check, even when one fails, and exits non-zero if any failed:

- Formatting: Prettier (frontend) and `ruff format` (backend)
- Linting: ESLint with the recommended TypeScript, React Hooks and accessibility rules (frontend) and `ruff check` (backend), both with a cyclomatic complexity limit of 15 per function
- Types: `tsc` (frontend) and `ty` (backend)
- Secrets: gitleaks over the git history and the working tree (the git-ignored `.env` is allowed)
- `npm test`: every test suite, with unit test coverage of at least 80%
  - `npm run test:web`: frontend unit tests (Vitest)
  - `npm run test:api`: API tests, including the full-size speed tests (pytest)
  - `npm run e2e`: end-to-end tests in installed Chrome (Playwright), on their own ports and a temporary database

`npm run check:quick` runs the same checks without the end-to-end tests, for a faster loop. `npm run format` fixes the formatting.

Fix any failure before finishing, without weakening a rule. If a rule doesn't suit this project, ask first. The browser tests fail on any console error or warning.
