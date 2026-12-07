import type { Page } from '@playwright/test';
import { TODAY } from '../playwright.config';
import { api, apiPost, card, column, dragWithKeyboard, dragWithMouse, expect, test } from './fixtures';

type Board = {
  columns: { stage: string; deals: { id: number; name: string; value: number; contact_id: number | null }[] }[];
  totals: { open_count: number; open_value: number; expected: number; late_count: number };
};

const board = (page: Page) => api<Board>(page, '/pipeline');
const ids = async (page: Page, stage: string) => (await board(page)).columns.find((c) => c.stage === stage)!.deals.map((d) => d.id);
const shownIds = (page: Page, stage: string) =>
  column(page, stage)
    .locator('li[data-deal-id]')
    .evaluateAll((els) => els.map((e) => Number(e.getAttribute('data-deal-id'))));
const money = (n: number) => `$${n.toLocaleString('en-US')}`;

/** Hold the move request until we say so, to see the screen change before the server replies. */
async function holdMoves(page: Page) {
  let release!: () => void;
  const released = new Promise<void>((r) => (release = r));
  await page.route('**/api/deals/*/move', async (route) => {
    await released;
    await route.continue();
  });
  return release;
}

test.beforeEach(async ({ page }) => {
  await page.goto('/pipeline');
  await expect(card(page, (await ids(page, 'new'))[0])).toBeVisible();
});

test('dragging to another column changes stage, probability and every total at once (SC4)', async ({ page }) => {
  const before = await board(page);
  const col = (stage: string) => before.columns.find((c) => c.stage === stage)!;
  const deal = col('new').deals[0];
  const target = col('proposal').deals[0];
  const release = await holdMoves(page);

  await dragWithMouse(page, card(page, deal.id), card(page, target.id), 'top');

  // Before the server has answered:
  await expect(column(page, 'proposal').getByTestId('column-count')).toHaveText(String(col('proposal').deals.length + 1));
  await expect(column(page, 'new').getByTestId('column-count')).toHaveText(String(col('new').deals.length - 1));
  await expect(card(page, deal.id)).toContainText('40%');
  const proposalValue = col('proposal').deals.reduce((s, d) => s + d.value, 0) + deal.value;
  await expect(column(page, 'proposal').getByTestId('column-totals')).toContainText(money(proposalValue));
  const expected = Math.round((before.totals.expected + deal.value * 0.3) * 100) / 100;
  await expect(page.getByRole('region', { name: 'Pipeline summary' })).toContainText(money(expected));

  release();
  await expect(page.getByText(`${deal.name} moved to Proposal.`)).toBeVisible();
  const saved = await api(page, `/deals/${deal.id}`);
  expect(saved.stage).toBe('proposal');
  expect(saved.probability).toBe(40);

  await page.goto('/deals?sort=updated_at&dir=desc');
  const row = page.getByRole('row').nth(1);
  await expect(row).toContainText(deal.name);
  await expect(row).toContainText('Proposal');
  await expect(row).toContainText('40%');
});

test('a card dropped in the middle of its own column stays there after a reload (B14)', async ({ page }) => {
  const order = await ids(page, 'qualified');
  const first = order[0];
  await dragWithMouse(page, card(page, first), card(page, order[3]), 'bottom');
  await expect.poll(() => ids(page, 'qualified')).not.toEqual(order);
  const saved = await ids(page, 'qualified');
  expect(saved.indexOf(first)).toBeGreaterThanOrEqual(2);
  expect(saved.indexOf(first)).toBeLessThan(order.length - 1);
  await page.reload();
  await expect.poll(() => shownIds(page, 'qualified')).toEqual(saved);
});

test('a card moves with the keyboard', async ({ page }) => {
  const order = await ids(page, 'negotiation');
  const deal = order[0];
  await dragWithKeyboard(page, card(page, deal), ['ArrowDown', 'ArrowDown']);
  await expect.poll(() => ids(page, 'negotiation')).not.toEqual(order);
  expect((await ids(page, 'negotiation')).indexOf(deal)).toBe(2);

  await dragWithKeyboard(page, card(page, deal), ['ArrowLeft']);
  await expect.poll(async () => (await api(page, `/deals/${deal}`)).stage).toBe('proposal');
  await expect(column(page, 'proposal').locator(`li[data-deal-id="${deal}"]`)).toBeVisible();
});

test('adding a deal from a column puts it at the top, at that stage', async ({ page }) => {
  await column(page, 'qualified').getByRole('button', { name: 'Add deal in Qualified' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByLabel(/Stage/)).toHaveValue('qualified');
  await dialog.getByLabel(/Name/).fill('Column deal');
  await dialog.getByLabel(/Value/).fill('7000');
  await dialog.getByRole('button', { name: 'Add deal' }).click();
  await expect(dialog).toBeHidden();
  const top = column(page, 'qualified').locator('li[data-deal-id]').first();
  await expect(top).toContainText('Column deal');
  await expect(top).toContainText('20%');
});

test('late cards show the badge', async ({ page }) => {
  const late = await api(page, '/deals?late=true');
  expect(late.total).toBe(5);
  for (const d of late.items) await expect(card(page, d.id).getByText('Late')).toBeVisible();
  await page.getByRole('button', { name: /Late only/ }).click();
  await expect(page.locator('li[data-deal-id]')).toHaveCount(5);
});

test('dropping on Won sets the close date and makes the contact a customer; Lost sets the close date', async ({ page }) => {
  const lead = await apiPost(page, '/contacts', { name: 'Winona Lead', status: 'lead' });
  const winner = await apiPost(page, '/deals', { name: 'Winning deal', stage: 'negotiation', value: 3000, contact_id: lead.id, close_date: '2027-02-01' });
  const loser = await apiPost(page, '/deals', { name: 'Losing deal', stage: 'proposal', value: 2000, close_date: '2027-03-01' });
  await page.reload();

  const won = await ids(page, 'won');
  await dragWithMouse(page, card(page, winner.id), card(page, won[0]), 'top');
  await expect(page.getByText(/Winning deal moved to Won\..*Winona Lead is now a customer\./)).toBeVisible();
  const lost = await ids(page, 'lost');
  await dragWithMouse(page, card(page, loser.id), card(page, lost[0]), 'top');
  await expect(page.getByText(/Losing deal moved to Lost\. Close date set to/)).toBeVisible();

  expect((await api(page, `/deals/${winner.id}`)).close_date).toBe(TODAY);
  expect((await api(page, `/deals/${loser.id}`)).close_date).toBe(TODAY);
  await page.goto(`/contacts/${lead.id}`);
  await expect(page.getByRole('heading', { name: /Winona Lead/ })).toContainText('Customer');
  await expect(page.getByRole('list', { name: 'Timeline' })).toContainText('Became a customer');
});
