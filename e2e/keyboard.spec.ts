import { api, expect, test } from './fixtures';

test('search, add, save and close from the keyboard (SC8)', async ({ page }) => {
  await page.goto('/contacts');
  await expect(page.getByRole('row').nth(1)).toBeVisible();

  await page.keyboard.press('/');
  await expect(page.getByLabel('Search contacts')).toBeFocused();
  await page.keyboard.type('n'); // typing in the field never fires shortcuts
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await page.keyboard.press('Escape');

  await page.keyboard.press('n');
  const dialog = page.getByRole('dialog');
  await expect(dialog).toContainText('Add contact');
  await expect(dialog.getByLabel(/Name/)).toBeFocused();
  await page.keyboard.type('Keyboard Kim');
  await page.keyboard.press('ControlOrMeta+Enter');
  await expect(dialog).toBeHidden();
  await expect(page.getByText('Contact saved')).toBeVisible();
  expect((await api(page, '/contacts?q=Keyboard Kim')).total).toBe(1);

  await page.keyboard.press('n');
  await expect(dialog).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
});

test('G then a letter goes to each section, and ? lists the shortcuts', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByTestId('figure-open')).toBeVisible();
  const sections: [string, string, RegExp][] = [
    ['p', 'Pipeline', /\/pipeline$/],
    ['l', 'Deals', /\/deals$/],
    ['o', 'Organizations', /\/organizations$/],
    ['c', 'Contacts', /\/contacts$/],
    ['d', 'Dashboard', /\/$/],
  ];
  for (const [key, title, url] of sections) {
    await page.locator('body').click({ position: { x: 600, y: 10 } });
    await page.keyboard.press('g');
    await page.keyboard.press(key);
    await expect(page).toHaveURL(url);
    await expect(page.getByRole('heading', { name: title, level: 1 })).toBeVisible();
  }
  await page.keyboard.press('Shift+?');
  const help = page.getByRole('dialog', { name: 'Keyboard shortcuts' });
  await expect(help).toContainText('Go to Pipeline');
  await expect(help).toContainText('Save the open form');
  await page.keyboard.press('Escape');
  await expect(help).toBeHidden();
});
