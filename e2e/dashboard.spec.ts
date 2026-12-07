import { api, card, column, dragWithMouse, expect, test } from './fixtures';

const money = (n: number) => `$${n.toLocaleString('en-US')}`;
const compact = (n: number) => (n >= 1000 ? `$${Math.round(n / 1000)}k` : `$${n}`);

test('the figures match the API (SC6)', async ({ page }) => {
  const d = await api(page, '/dashboard');
  await page.goto('/');
  await expect(page.getByTestId('figure-open')).toContainText(money(d.pipeline.open_value));
  await expect(page.getByTestId('figure-open')).toContainText(`${d.pipeline.open_count} open deals · ${d.pipeline.late_count} late`);
  await expect(page.getByTestId('figure-expected')).toContainText(money(d.pipeline.expected));
  await expect(page.getByTestId('figure-rate')).toHaveText(`Win rate${Math.round(d.win_rate.rate * 100)}%`);
  await expect(page.getByTestId('follow-up-counts')).toHaveText(
    `${d.follow_ups.overdue_count} overdue · ${d.follow_ups.upcoming_count} in the next 7 days`,
  );
  const funnel = page.getByRole('region', { name: 'Pipeline funnel' });
  for (const f of d.funnel) await expect(funnel).toContainText(`${f.count} deal${f.count === 1 ? '' : 's'}`);
  const recent = page.getByRole('region', { name: 'Recent activity' }).getByRole('listitem');
  await expect(recent).toHaveCount(12);
});

test('winning a deal on the board changes revenue, win rate and recent activity (SC6)', async ({ page }) => {
  const before = await api(page, '/dashboard');
  const board = await api(page, '/pipeline');
  const deal = board.columns.find((c: any) => c.stage === 'negotiation').deals[0];
  await page.goto('/');
  await expect(page.getByTestId('figure-rate')).toContainText(`${Math.round(before.win_rate.rate * 100)}%`);

  await page.getByRole('navigation', { name: 'Sections' }).getByRole('link', { name: 'Pipeline' }).click();
  const won = column(page, 'won').locator('li[data-deal-id]').first();
  await dragWithMouse(page, card(page, deal.id), won, 'top');
  await expect(page.getByText(`${deal.name} moved to Won.`, { exact: false })).toBeVisible();
  await page.getByRole('navigation', { name: 'Sections' }).getByRole('link', { name: 'Dashboard' }).click();

  const after = await api(page, '/dashboard');
  expect(after.won_this_month.value).toBe(before.won_this_month.value + deal.value);
  const rate = Math.round(((before.win_rate.won + 1) / (before.win_rate.won + before.win_rate.lost + 1)) * 100);
  await expect(page.getByTestId('figure-rate')).toContainText(`${rate}%`);
  await expect(page.getByTestId('figure-won')).toContainText(compact(after.won_this_month.value).replace('k', ''));
  await expect(page.getByTestId('figure-open')).toContainText(money(before.pipeline.open_value - deal.value));
  await expect(page.getByRole('region', { name: 'Recent activity' }).getByRole('listitem').first()).toContainText(
    `${deal.name} moved from Negotiation to Won`,
  );
});

test('the line chart, bar chart and funnel are drawn, with tooltips and table views (SC7)', async ({ page }) => {
  await page.goto('/');
  const revenue = page.getByRole('region', { name: 'Revenue won, last 12 months' });
  await expect(revenue.locator('.recharts-line-curve').first()).toBeVisible();
  await expect(revenue.locator('.recharts-area-area')).toBeVisible();
  const box = (await revenue.locator('.recharts-surface').boundingBox())!;
  await page.mouse.move(box.x + box.width * 0.5, box.y + box.height * 0.5);
  await expect(page.locator('.recharts-tooltip-wrapper .tooltip')).toContainText(/USD · \d+ deals?/);

  const bars = page.getByRole('region', { name: 'Deals won and lost' });
  expect(await bars.locator('.recharts-bar-rectangle').count()).toBeGreaterThan(12);
  const barBox = (await bars.locator('.recharts-surface').boundingBox())!;
  await page.mouse.move(barBox.x + barBox.width * 0.6, barBox.y + barBox.height * 0.4);
  await expect(bars.locator('.recharts-tooltip-wrapper .tooltip')).toContainText('Won');

  const funnel = page.getByRole('region', { name: 'Pipeline funnel' });
  await expect(funnel.locator('polygon')).toHaveCount(5);
  await funnel.locator('svg').first().hover();
  await expect(page.getByRole('tooltip')).toContainText('New:');

  await bars.getByRole('button', { name: 'Table' }).click();
  await expect(bars.getByRole('table')).toContainText('December 2026');
});
