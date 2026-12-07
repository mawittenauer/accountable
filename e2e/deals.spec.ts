import { api, apiPost, expect, test } from './fixtures';

test('add with name, stage and value; late deals are flagged (SC2, SC4)', async ({ page }) => {
  await page.goto('/deals');
  await page.getByRole('button', { name: 'Add deal' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel(/Name/).fill('Minimal deal');
  await dialog.getByLabel(/Stage/).selectOption('qualified');
  await dialog.getByLabel(/Value/).fill('12500');
  await dialog.getByLabel(/Close date/).fill('2026-12-01');
  await dialog.getByRole('button', { name: 'Add deal' }).click();
  await expect(dialog).toBeHidden();
  const row = page.getByRole('row', { name: /Minimal deal/ });
  await expect(row).toContainText('$12,500');
  await expect(row).toContainText('Qualified');
  await expect(row).toContainText('20%');
  await expect(row.getByText('Late')).toBeVisible();

  await page.getByRole('button', { name: /Late only/ }).click();
  const late = await api(page, '/deals?late=true');
  await expect(page.getByRole('row')).toHaveCount(late.total + 1);
  await expect(page.locator('.badge-late')).toHaveCount(late.total);
});

test('changing the stage in the form changes the probability (B2)', async ({ page }) => {
  const deal = await apiPost(page, '/deals', { name: 'Stage form deal', stage: 'proposal', value: 1000, probability: 55 });
  await page.goto(`/deals/${deal.id}`);
  await expect(page.getByRole('region', { name: 'Details' })).toContainText('55%');
  await page.getByRole('button', { name: 'Edit' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel(/Stage/).selectOption('negotiation');
  await expect(dialog.getByLabel(/Probability/)).toHaveValue('60');
  await dialog.getByRole('button', { name: 'Save changes' }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByRole('region', { name: 'Details' })).toContainText('Negotiation');
  await expect(page.getByRole('region', { name: 'Details' })).toContainText('60%');
  await expect(page.getByRole('list', { name: 'Timeline' })).toContainText('Moved from Proposal to Negotiation');
  await page.goto('/deals?q=Stage form');
  await expect(page.getByRole('row', { name: /Stage form deal/ })).toContainText('60%');
});

test("deleting a deal removes its activities from the contact's timeline (B12)", async ({ page }) => {
  const c = await apiPost(page, '/contacts', { name: 'Timeline Keeper' });
  const deal = await apiPost(page, '/deals', { name: 'Doomed deal', stage: 'new', value: 100, contact_id: c.id });
  await apiPost(page, '/activities', { kind: 'call', description: 'Call about the doomed deal', occurred_at: '2026-12-02T10:00:00', deal_id: deal.id });
  await apiPost(page, '/activities', { kind: 'note', description: 'Personal note', occurred_at: '2026-12-01T10:00:00', contact_id: c.id });
  await page.goto(`/contacts/${c.id}`);
  await expect(page.getByRole('list', { name: 'Timeline' })).toContainText('Call about the doomed deal');

  await page.goto(`/deals/${deal.id}`);
  await page.getByRole('button', { name: 'Delete deal' }).click();
  const confirm = page.getByRole('alertdialog');
  await expect(confirm).toContainText('1 activity will be deleted with it.');
  await confirm.getByRole('button', { name: 'Delete deal' }).click();
  await expect(page).toHaveURL(/\/deals$/);

  await page.goto(`/contacts/${c.id}`);
  const timeline = page.getByRole('list', { name: 'Timeline' });
  await expect(timeline).toContainText('Personal note');
  await expect(timeline).not.toContainText('doomed deal');
});
