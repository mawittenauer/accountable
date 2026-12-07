import { api, expect, test } from './fixtures';

test('opens on the dashboard, with sample data on every section (SC1)', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Dashboard', level: 1 })).toBeVisible();
  await expect(page.getByTestId('figure-open')).toContainText('USD');
  await expect(page.getByRole('region', { name: 'Follow-ups' }).getByRole('row')).not.toHaveCount(0);

  const sections = [
    { name: 'Pipeline', check: page.locator('li[data-deal-id]').first() },
    { name: 'Deals', check: page.getByRole('row').nth(1) },
    { name: 'Organizations', check: page.getByRole('row').nth(1) },
    { name: 'Contacts', check: page.getByRole('row').nth(1) },
    { name: 'Dashboard', check: page.getByTestId('figure-open') },
  ];
  for (const s of sections) {
    await page.getByRole('navigation', { name: 'Sections' }).getByRole('link', { name: s.name }).click();
    await expect(page.getByRole('heading', { name: s.name, level: 1 })).toBeVisible();
    await expect(s.check).toBeVisible();
  }
  const orgs = await api(page, '/organizations');
  expect(orgs.total).toBe(20);
});

test('fonts load without an internet connection', async ({ page, context }) => {
  const outside: string[] = [];
  await context.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (route) => {
    outside.push(route.request().url());
    return route.abort();
  });
  await page.goto('/');
  await expect(page.getByTestId('figure-open')).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  const loaded = await page.evaluate(() => [
    document.fonts.check('600 14px "Instrument Sans"'),
    document.fonts.check('400 26px "Instrument Serif"'),
    document.fonts.check('600 14px "JetBrains Mono"'),
  ]);
  expect(loaded).toEqual([true, true, true]);
  expect(outside).toEqual([]);
});
