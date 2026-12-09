// Claude Code Stop hook: runs `npm run check:quick` when Claude finishes a turn.
// On failure it blocks the stop once (exit 2) and sends the failing steps back
// to Claude. When Claude stops again after that (stop_hook_active), it lets it
// stop, so it can never loop.
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const input = JSON.parse(readFileSync(0, 'utf8') || '{}');
if (input.stop_hook_active) process.exit(0);

const run = spawnSync('npm', ['run', 'check:quick'], {
  cwd: process.env.CLAUDE_PROJECT_DIR || process.cwd(),
  encoding: 'utf8',
  maxBuffer: 64 * 1024 * 1024,
});
if (run.status === 0) process.exit(0);

// Keep only the output of the steps that failed, and the tail of each.
const output = `${run.stdout}${run.stderr}`;
const failed = [...output.matchAll(/^FAIL {2}(.+)$/gm)].map((m) => m[1]);
const sections = output.split(/^(?==== )/m);
const details = failed.map((name) => {
  const section = sections.find((s) => s.startsWith(`=== ${name}:`)) ?? `=== ${name}\n`;
  const lines = section.trimEnd().split('\n');
  return lines.length > 60 ? [lines[0], '…', ...lines.slice(-59)].join('\n') : lines.join('\n');
});

process.stderr.write(
  `npm run check:quick failed (${failed.length ? failed.join(', ') : 'see output'}). ` +
    `Fix these before finishing:\n\n${details.join('\n\n') || output.slice(-4000)}\n`,
);
process.exit(2);
