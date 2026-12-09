// Runs every step, even after one fails, then exits non-zero if any failed.
import { spawnSync } from 'node:child_process';

export function runSteps(steps) {
  const results = steps.map(([name, command]) => {
    console.log(`\n=== ${name}: ${command}\n`);
    const run = spawnSync(command, { stdio: 'inherit', shell: true });
    return { name, ok: run.status === 0 };
  });

  console.log('\n=== Summary');
  for (const r of results) console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${r.name}`);
  const failed = results.filter((r) => !r.ok).length;
  console.log(failed ? `\n${failed} of ${results.length} failed.` : `\nAll ${results.length} passed.`);
  process.exit(failed ? 1 : 0);
}
