import { api, apiPost, expect, test } from './fixtures';

test('add with only a name, search, sort, edit and reload (SC2)', async ({ page }) => {
  await page.goto('/organizations');
  await page.getByRole('button', { name: 'Add organization' }).first().click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel(/Name/).fill('Zephyr Test Works');
  await dialog.getByRole('button', { name: 'Add organization' }).click();
  await expect(page.getByText('Organization saved')).toBeVisible();
  await expect(dialog).toBeHidden();

  await page.getByLabel('Search organizations').fill('zephyr');
  await expect(page.getByRole('row')).toHaveCount(2);
  await expect(page).toHaveURL(/q=zephyr/);
  await page.getByLabel('Search organizations').fill('');
  await expect(page.getByRole('row')).toHaveCount(22);

  await page.getByRole('button', { name: 'Name' }).click(); // already ascending by name: now descending
  await expect(page.getByRole('row').nth(1)).toContainText('Zephyr Test Works');
  await page.getByRole('button', { name: 'Name' }).click();
  await expect(page.getByRole('row').nth(1)).not.toContainText('Zephyr Test Works');

  await page.getByLabel('Search organizations').fill('zephyr');
  await expect(page.getByRole('row')).toHaveCount(2);
  await page.getByRole('button', { name: 'Actions for Zephyr Test Works' }).click();
  await page.getByRole('menuitem', { name: 'Edit' }).click();
  await dialog.getByLabel(/Industry/).fill('Manufacturing');
  await dialog.getByLabel(/Website/).fill('not a site');
  await dialog.getByRole('button', { name: 'Save changes' }).click();
  await expect(dialog.getByText('Enter a web address like example.com')).toBeVisible();
  await dialog.getByLabel(/Website/).fill('zephyr.example.com');
  await dialog.getByRole('button', { name: 'Save changes' }).click();
  await expect(dialog).toBeHidden();
  await page.reload();
  await expect(page.getByRole('row', { name: /Zephyr Test Works/ })).toContainText('Manufacturing');
});

test('its page lists contacts and deals with a combined timeline, and deleting keeps them (SC3, B10)', async ({ page }) => {
  const org = await apiPost(page, '/organizations', { name: 'Timeline Testers' });
  const ada = await apiPost(page, '/contacts', { name: 'Ada Timeline', organization_id: org.id });
  const deal = await apiPost(page, '/deals', { name: 'Timeline deal', stage: 'proposal', value: 5000, organization_id: org.id, contact_id: ada.id });
  await apiPost(page, '/activities', { kind: 'call', description: 'Called Ada about the deal', occurred_at: '2026-12-05T10:00:00', deal_id: deal.id });
  await apiPost(page, '/activities', { kind: 'note', description: 'Ada likes mornings', occurred_at: '2026-12-04T10:00:00', contact_id: ada.id });

  await page.goto(`/organizations/${org.id}`);
  await expect(page.getByRole('heading', { name: 'Timeline Testers' })).toBeVisible();
  const contacts = page.getByRole('region', { name: 'Contacts' });
  await expect(contacts.getByRole('link', { name: 'Ada Timeline' })).toBeVisible();
  await expect(page.getByRole('region', { name: 'Deals' }).getByRole('link', { name: 'Timeline deal' })).toBeVisible();
  const timeline = page.getByRole('list', { name: 'Timeline' }).getByRole('listitem');
  await expect(timeline).toHaveCount(2);
  await expect(timeline.nth(0)).toContainText('Called Ada about the deal');
  await expect(timeline.nth(1)).toContainText('Ada likes mornings');

  await page.getByRole('button', { name: 'Delete organization' }).click();
  const confirm = page.getByRole('alertdialog');
  await expect(confirm).toContainText('Delete Timeline Testers?');
  await expect(confirm).toContainText('Its 1 contact and 1 deal will be kept without an organization.');
  await confirm.getByRole('button', { name: 'Delete organization' }).click();
  await expect(page).toHaveURL(/\/organizations$/);
  await expect(page.getByText('Organization deleted')).toBeVisible();

  const kept = await api(page, `/contacts/${ada.id}`);
  expect(kept.organization_id).toBeNull();
  expect((await api(page, `/deals/${deal.id}`)).organization_id).toBeNull();
  await page.goto(`/contacts/${ada.id}`);
  await expect(page.getByRole('region', { name: 'Details' })).toContainText('Organization—');
});
