import { test as base, expect, type Locator, type Page } from '@playwright/test';
import { API_PORT, TODAY } from '../playwright.config';

export const API = `http://127.0.0.1:${API_PORT}/api`;

let lastFile = '';

type Fixtures = { consoleProblems: string[] };

/**
 * Every test fails on a console error or warning (N5). The database goes back to the
 * sample data before each file, and the browser's clock says it is the tests' fixed today.
 */
export const test = base.extend<Fixtures>({
  consoleProblems: [
    async ({ page, request }, use, testInfo) => {
      if (testInfo.file !== lastFile) {
        lastFile = testInfo.file;
        const r = await request.post(`${API}/_test/reset`);
        expect(r.ok()).toBe(true);
      }
      const now = new Date();
      await page.clock.setFixedTime(new Date(`${TODAY}T${now.toISOString().slice(11, 19)}Z`));
      const problems: string[] = [];
      page.on('console', (m) => {
        if (m.type() === 'error' || m.type() === 'warning') problems.push(`${m.type()}: ${m.text()}`);
      });
      page.on('pageerror', (e) => problems.push(`pageerror: ${e.message}`));
      await use(problems);
      expect(problems, 'the browser console should stay clean').toEqual([]);
    },
    { auto: true },
  ],
});

export { expect };

export async function api<T = any>(page: Page, path: string): Promise<T> {
  const r = await page.request.get(`${API}${path}`);
  expect(r.ok()).toBe(true);
  return r.json();
}

export async function apiPost<T = any>(page: Page, path: string, body: unknown): Promise<T> {
  const r = await page.request.post(`${API}${path}`, { data: body });
  expect(r.ok(), await r.text()).toBe(true);
  return r.json();
}

export const column = (page: Page, stage: string) => page.locator(`section[data-stage="${stage}"]`);
export const card = (page: Page, id: number) => page.locator(`li[data-deal-id="${id}"]`);

/** Drag with the mouse, in small steps so dnd-kit sees a real drag. */
export async function dragWithMouse(page: Page, from: Locator, to: Locator, where: 'top' | 'middle' | 'bottom' = 'middle') {
  await to.scrollIntoViewIfNeeded();
  const a = (await from.boundingBox())!;
  const b = (await to.boundingBox())!;
  await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
  await page.mouse.down();
  await page.mouse.move(a.x + a.width / 2 + 8, a.y + a.height / 2 + 8, { steps: 4 });
  const y = where === 'top' ? b.y + 4 : where === 'bottom' ? b.y + b.height - 4 : b.y + b.height / 2;
  await page.mouse.move(b.x + b.width / 2, y, { steps: 20 });
  await page.waitForTimeout(150);
  await page.mouse.move(b.x + b.width / 2, y + 1, { steps: 2 });
  await page.mouse.up();
}

/**
 * Drag with the keyboard: Space to pick up, arrows to move, Space to drop.
 * dnd-kit only starts listening for arrow keys on a timer after the pick-up, and Chrome runs
 * key presses ahead of timers. So wait for the pick-up announcement, then for a timer queued
 * after dnd-kit's, before pressing any arrow; otherwise a busy page can drop the first arrow.
 */
export async function dragWithKeyboard(page: Page, from: Locator, keys: string[]) {
  const id = await from.getAttribute('data-deal-id');
  await from.getByRole('button').focus();
  await page.keyboard.press('Space');
  // dnd-kit says "Picked up…", then at once "…was moved over…"; a previous drag ends with "…dropped…".
  await expect(page.locator('[id^="DndLiveRegion"]')).toHaveText(
    new RegExp(`^(Picked up draggable item ${id}\\.|Draggable item ${id} was moved over )`),
  );
  await page.evaluate(() => new Promise((r) => setTimeout(r, 0)));
  for (const key of keys) {
    await page.keyboard.press(key);
    await page.waitForTimeout(120);
  }
  await page.keyboard.press('Space');
}

/** Pick an option in one of the app's combo boxes. */
export async function pick(page: Page, label: RegExp | string, name: string) {
  await page.getByRole('button', { name: label }).click();
  await page.getByRole('combobox', { name: /Search/ }).fill(name);
  await page.getByRole('option', { name: new RegExp(name) }).first().click();
}
