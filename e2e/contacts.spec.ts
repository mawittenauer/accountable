import { api, apiPost, expect, test } from './fixtures';

test('add a lead with only a name, filter by status, edit and reload (SC2, SC3)', async ({ page }) => {
  await page.goto('/contacts');
  await page.getByRole('button', { name: 'Add contact' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('button', { name: 'Add contact' }).click();
  await expect(dialog.getByText('Enter a name')).toBeVisible();
  await dialog.getByLabel(/Name/).fill('Quinn Newlead');
  await dialog.getByRole('button', { name: 'Add contact' }).click();
  await expect(dialog).toBeHidden();

  const counts = { lead: 0, qualified: 0, customer: 0 };
  for (const status of Object.keys(counts) as (keyof typeof counts)[]) {
    counts[status] = (await api(page, `/contacts?status=${status}`)).total;
  }
  expect(counts.lead).toBe(33);
  const filters = page.getByRole('group', { name: 'Filter by status' });
  for (const [status, label] of [['lead', 'Lead'], ['qualified', 'Qualified'], ['customer', 'Customer']] as const) {
    await filters.getByRole('button', { name: label }).click();
    await expect(page).toHaveURL(new RegExp(`status=${status}`));
    await expect(page.getByText(`1–${counts[status]} of ${counts[status]}`)).toBeVisible();
    const badges = page.getByRole('cell').locator(`.badge-${status}`);
    await expect(badges).toHaveCount(counts[status]);
  }
  await filters.getByRole('button', { name: 'Lead' }).click();
  await page.getByLabel('Search contacts').fill('quinn');
  await expect(page.getByRole('row')).toHaveCount(2);
  await filters.getByRole('button', { name: 'Customer' }).click();
  await expect(page.getByText('No contacts match “quinn” in customers.')).toBeVisible();
  await filters.getByRole('button', { name: 'All' }).click();

  await page.getByRole('row', { name: /Quinn Newlead/ }).click();
  await expect(page.getByRole('heading', { name: /Quinn Newlead/ })).toBeVisible();
  await page.getByRole('button', { name: 'Edit' }).click();
  await dialog.getByLabel(/Email/).fill('quinn@example.com');
  await dialog.getByLabel(/Status/).selectOption('qualified');
  await dialog.getByRole('button', { name: 'Save changes' }).click();
  await expect(dialog).toBeHidden();
  await page.reload();
  await expect(page.getByRole('region', { name: 'Details' })).toContainText('quinn@example.com');
  await expect(page.getByRole('heading', { name: /Quinn Newlead/ })).toContainText('Qualified');
});

test('deleting a contact keeps their deals without a main contact (B11)', async ({ page }) => {
  const c = await apiPost(page, '/contacts', { name: 'Gone Soon' });
  const deal = await apiPost(page, '/deals', { name: 'Orphaned deal', stage: 'new', value: 100, contact_id: c.id });
  await apiPost(page, '/activities', { kind: 'note', description: 'Only about them', occurred_at: '2026-12-01T10:00:00', contact_id: c.id });
  await page.goto('/contacts?q=gone');
  await page.getByRole('button', { name: 'Actions for Gone Soon' }).click();
  await page.getByRole('menuitem', { name: 'Delete' }).click();
  const confirm = page.getByRole('alertdialog');
  await expect(confirm).toContainText('Their 1 deal will be kept with no main contact. 1 activity linked only to them will be deleted.');
  await confirm.getByRole('button', { name: 'Delete contact' }).click();
  await expect(page.getByText('No contacts match “gone”.')).toBeVisible();
  await page.goto(`/deals/${deal.id}`);
  await expect(page.getByRole('region', { name: 'Details' })).toContainText('Main contact—');
});
