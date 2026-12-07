import { execSync, spawn, type ChildProcess } from 'node:child_process';
import path from 'node:path';
import { TODAY } from '../playwright.config';
import { expect, test } from './fixtures';

const ROOT = path.resolve(__dirname, '..');
const SECOND_PORT = 8766;
const env = { ...process.env, DATABASE_URL: process.env.E2E_DB_URL!, ACCOUNTABLE_TODAY: TODAY };

async function startBackend(): Promise<ChildProcess> {
  const proc = spawn('uv', ['run', 'uvicorn', 'backend.app.main:app', '--port', String(SECOND_PORT)], { cwd: ROOT, env, stdio: 'ignore' });
  for (let i = 0; i < 100; i++) {
    try {
      if ((await fetch(`http://127.0.0.1:${SECOND_PORT}/api/health`)).ok) return proc;
    } catch {
      /* not up yet */
    }
    await new Promise((r) => setTimeout(r, 100));
  }
  throw new Error('the second backend did not start');
}

async function stop(proc: ChildProcess) {
  const exited = new Promise((r) => proc.once('exit', r));
  proc.kill('SIGTERM');
  await exited;
}

test('changes survive a refresh and a restart; npm run seed brings back the sample (SC2, N2, N3)', async ({ page }) => {
  test.setTimeout(90_000);
  await page.goto('/organizations');
  await page.getByRole('button', { name: 'Add organization' }).click();
  await page.getByRole('dialog').getByLabel(/Name/).fill('Persistent Partners');
  await page.getByRole('dialog').getByRole('button', { name: 'Add organization' }).click();
  await expect(page.getByRole('dialog')).toBeHidden();
  await page.reload();
  await page.getByLabel('Search organizations').fill('persistent');
  await expect(page.getByRole('row', { name: /Persistent Partners/ })).toBeVisible();

  // A brand-new backend process, started twice, reads the same database file.
  for (let round = 0; round < 2; round++) {
    const backend = await startBackend();
    const found = await (await fetch(`http://127.0.0.1:${SECOND_PORT}/api/organizations?q=persistent`)).json();
    expect(found.total).toBe(1);
    await stop(backend);
  }

  execSync('npm run seed', { cwd: ROOT, env, stdio: 'ignore' });
  await page.goto('/organizations?q=persistent');
  await expect(page.getByText('No organizations match “persistent”.')).toBeVisible();
  await page.goto('/organizations');
  await expect(page.getByText('1–20 of 20')).toBeVisible();
});
