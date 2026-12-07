// Runs every test suite, even after one fails, then exits non-zero if any failed.
import { spawnSync } from 'node:child_process';

const suites = [
  ['Frontend unit tests (Vitest)', 'test:web'],
  ['API tests (pytest)', 'test:api'],
  ['End-to-end tests (Playwright)', 'e2e'],
];

const results = suites.map(([name, script]) => {
  console.log(`\n=== ${name}: npm run ${script}\n`);
  const run = spawnSync('npm', ['run', script], { stdio: 'inherit', shell: process.platform === 'win32' });
  return { name, ok: run.status === 0 };
});

console.log('\n=== Summary');
for (const r of results) console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${r.name}`);
const failed = results.filter((r) => !r.ok).length;
console.log(failed ? `\n${failed} of ${results.length} suites failed.` : `\nAll ${results.length} suites passed.`);
process.exit(failed ? 1 : 0);
