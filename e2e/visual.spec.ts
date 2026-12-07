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
