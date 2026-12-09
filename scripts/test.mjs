// npm test: every test suite, even after one fails, then exits non-zero if any failed.
import { runSteps } from './steps.mjs';

runSteps([
  ['Frontend unit tests (Vitest, 80% coverage)', 'npm run test:web'],
  ['API tests (pytest, 80% coverage)', 'npm run test:api'],
  ['End-to-end tests (Playwright)', 'npm run e2e'],
]);
