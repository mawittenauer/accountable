// npm run check: formatting, linting, types, secrets and every test suite.
// With --quick (npm run check:quick), the end-to-end tests are left out.
import { runSteps } from './steps.mjs';

const quick = process.argv.includes('--quick');

runSteps([
  ['Frontend formatting (Prettier)', 'npm run format:check -w frontend'],
  ['Frontend lint (ESLint)', 'npm run lint -w frontend'],
  ['Frontend types (tsc)', 'npm run typecheck -w frontend'],
  ['Backend formatting (ruff format)', 'uv run ruff format --check backend'],
  ['Backend lint (ruff check)', 'uv run ruff check backend'],
  ['Backend types (ty)', 'uv run ty check backend'],
  ['Secrets in git history (gitleaks)', 'gitleaks git . --config .gitleaks.toml --no-banner --redact'],
  ['Secrets in the working tree (gitleaks)', 'gitleaks dir . --config .gitleaks.toml --no-banner --redact'],
  ['Frontend unit tests (Vitest, 80% coverage)', 'npm run test:web'],
  ['API tests (pytest, 80% coverage)', 'npm run test:api'],
  ...(quick ? [] : [['End-to-end tests (Playwright)', 'npm run e2e']]),
]);
