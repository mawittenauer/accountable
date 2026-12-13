import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';

/** Light and dark mode (S11, SC2): the button, Shift+D, remembering, and everything following. */

const PAGE_DARK = 'rgb(4, 35, 46)'; // #04232E
const BLACK = 'rgb(0, 0, 0)';
const SEA_MIST = 'rgb(205, 216, 219)';

const html = (page: Page) => page.locator('html');
const rail = (page: Page) => page.getByRole('navigation', { name: 'Sections' });
const background = (page: Page, selector: string) =>
  page.locator(selector).first().evaluate((el) => getComputedStyle(el).backgroundColor);

async function openDashboard(page: Page) {
  await page.goto('/');
  await expect(page.getByTestId('figure-open')).toBeVisible();
}

/**
 * Records the mode at the two moments that matter for a flash of light mode: when <body>
 * first appears, and when the app first renders into #root.
 */
async function watchFirstPaint(page: Page) {
  await page.addInitScript(() => {
    const seen: Record<string, string | null> = {};
    (window as unknown as { themeAtStart: typeof seen }).themeAtStart = seen;
    new MutationObserver((_, observer) => {
      const theme = document.documentElement.getAttribute('data-theme');
      if (document.body && !('body' in seen)) seen.body = theme;
      if (document.getElementById('root')?.hasChildNodes() && !('app' in seen)) {
        seen.app = theme;
        observer.disconnect();
      }
    }).observe(document, { childList: true, subtree: true });
  });
}

test('a fresh browser opens in light mode', async ({ page }) => {
  await openDashboard(page);
  await expect(html(page)).not.toHaveAttribute('data-theme');
  expect(await background(page, 'body')).toBe('rgb(240, 244, 245)'); // #F0F4F5
  await expect(rail(page).getByRole('button', { name: 'Switch to dark mode' })).toBeVisible();
});

test('the rail button switches to dark mode, which survives a reload and a change of section', async ({ page }) => {
  await openDashboard(page);
  await rail(page).getByRole('button', { name: 'Switch to dark mode' }).click();
  await expect(html(page)).toHaveAttribute('data-theme', 'dark');
  expect(await background(page, 'body')).toBe(PAGE_DARK);
  expect(await background(page, '.panel')).toBe(BLACK);

  await watchFirstPaint(page);
  await page.reload();
  await expect(page.getByTestId('figure-open')).toBeVisible();
  await expect(html(page)).toHaveAttribute('data-theme', 'dark');
  expect(await page.evaluate(() => (window as unknown as { themeAtStart: object }).themeAtStart)).toEqual({
    body: 'dark',
    app: 'dark',
  });

  await rail(page).getByRole('link', { name: 'Pipeline' }).click();
  await expect(page).toHaveURL(/\/pipeline$/);
  await expect(html(page)).toHaveAttribute('data-theme', 'dark');
  expect(await background(page, 'section[data-stage]')).toBe(BLACK);

  await rail(page).getByRole('button', { name: 'Switch to light mode' }).click();
  await expect(html(page)).not.toHaveAttribute('data-theme');
  await page.reload();
  await expect(page.locator('li[data-deal-id]').first()).toBeVisible();
  await expect(html(page)).not.toHaveAttribute('data-theme');
  await expect(rail(page).getByRole('button', { name: 'Switch to dark mode' })).toBeVisible();
});

test('Shift+D switches the mode both ways, and ? lists it', async ({ page }) => {
  await openDashboard(page);
  await page.keyboard.press('Shift+D');
  await expect(html(page)).toHaveAttribute('data-theme', 'dark');
  await page.keyboard.press('Shift+D');
  await expect(html(page)).not.toHaveAttribute('data-theme');

  await page.keyboard.press('?');
  await expect(page.getByRole('dialog')).toContainText('Switch between light and dark mode');
});

test('dialogs and toasts follow dark mode', async ({ page }) => {
  await openDashboard(page);
  await page.keyboard.press('Shift+D');
  await expect(html(page)).toHaveAttribute('data-theme', 'dark');

  await page.getByRole('button', { name: 'Add deal' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toContainText('Add deal');
  expect(await dialog.evaluate((el) => getComputedStyle(el).backgroundColor)).toBe(BLACK);
  expect(await dialog.evaluate((el) => getComputedStyle(el).color)).toBe(SEA_MIST);

  await dialog.getByLabel(/Name/).fill('Dark mode deal');
  await dialog.getByLabel(/Value/).fill('5000');
  await dialog.getByRole('button', { name: 'Add deal' }).click();
  await expect(dialog).toBeHidden();
  const toast = page.locator('[data-sonner-toast]').filter({ hasText: 'Deal saved' });
  await expect(toast).toBeVisible();
  expect(await toast.evaluate((el) => getComputedStyle(el).backgroundColor)).toBe(BLACK);
  expect(await toast.evaluate((el) => getComputedStyle(el).color)).toBe(SEA_MIST);
});
