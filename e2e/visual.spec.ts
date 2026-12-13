import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';

/**
 * Catches unintended layout changes on the two showcase screens. It doesn't judge whether the
 * design is good. Times of day and the greeting change with the clock, so they are masked.
 * After an intended change, refresh the saved images with: npx playwright test visual --update-snapshots=all
 */
test('dashboard', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('.recharts-line-curve').first()).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  await expect(page).toHaveScreenshot('dashboard.png', {
    fullPage: true,
    mask: [page.locator('time'), page.locator('.font-serif')],
  });
});

test('pipeline board', async ({ page }) => {
  await page.goto('/pipeline');
  await expect(page.locator('li[data-deal-id]').first()).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  await expect(page).toHaveScreenshot('pipeline.png', { fullPage: true });
});

/** The same screens in dark mode, switched on with the rail's button. */
async function switchToDark(page: Page) {
  await page.getByRole('navigation', { name: 'Sections' }).getByRole('button', { name: 'Switch to dark mode' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.mouse.move(1430, 895); // onto empty page, so the button's tooltip closes and nothing is hovered
  await expect(page.getByRole('tooltip')).toHaveCount(0);
}

test('dashboard, dark', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('.recharts-line-curve').first()).toBeVisible();
  await switchToDark(page);
  await page.evaluate(() => document.fonts.ready);
  await expect(page).toHaveScreenshot('dashboard-dark.png', {
    fullPage: true,
    mask: [page.locator('time'), page.locator('.font-serif')],
  });
});

test('pipeline board, dark', async ({ page }) => {
  await page.goto('/pipeline');
  await expect(page.locator('li[data-deal-id]').first()).toBeVisible();
  await switchToDark(page);
  await page.evaluate(() => document.fonts.ready);
  await expect(page).toHaveScreenshot('pipeline-dark.png', { fullPage: true });
});
