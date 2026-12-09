import { apiPost, card, column, dragWithMouse, expect, pick, test } from './fixtures';

test('a call with a follow-up shows on every timeline, newest first, and on the dashboard until done (SC5)', async ({ page }) => {
  const org = await apiPost(page, '/organizations', { name: 'Follow-up Foods' });
  const ada = await apiPost(page, '/contacts', { name: 'Ada Follow', organization_id: org.id });
  const deal = await apiPost(page, '/deals', { name: 'Follow-up deal', stage: 'new', value: 5000, organization_id: org.id, contact_id: ada.id });
  await apiPost(page, '/activities', { kind: 'note', description: 'Older note on Ada', occurred_at: '2026-11-20T10:00:00', contact_id: ada.id });

  // Log a call with a follow-up from the deal's page.
  await page.goto(`/deals/${deal.id}`);
  await page.getByRole('button', { name: 'Log activity' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByRole('button', { name: /^Deal/ })).toContainText('Follow-up deal');
  await dialog.getByText('Call', { exact: true }).click();
  await dialog.getByLabel(/What happened/).fill('Call Ada about the rollout plan');
  await dialog.getByLabel(/Follow-up date/).fill('2026-12-10');
  await dialog.getByRole('button', { name: 'Log activity' }).click();
  await expect(page.getByText('Activity logged')).toBeVisible();

  for (const path of [`/deals/${deal.id}`, `/contacts/${ada.id}`, `/organizations/${org.id}`]) {
    await page.goto(path);
    const first = page.getByRole('list', { name: 'Timeline' }).getByRole('listitem').first();
    await expect(first).toContainText('Call Ada about the rollout plan');
    await expect(first.getByTestId('follow-up')).toHaveText('Follow-up 10 Dec');
  }
  await expect(page.getByRole('list', { name: 'Timeline' }).getByRole('listitem').last()).toContainText('Older note on Ada');

  // A stage change appears as an entry.
  await page.goto('/pipeline');
  const target = column(page, 'qualified').locator('li[data-deal-id]').first();
  await dragWithMouse(page, card(page, deal.id), target, 'top');
  await expect(page.getByText('Follow-up deal moved to Qualified.')).toBeVisible();
  await page.goto(`/deals/${deal.id}`);
  await expect(page.getByRole('list', { name: 'Timeline' }).getByRole('listitem').first()).toContainText('Moved from New to Qualified');

  // The dashboard lists it as upcoming; an overdue one is flagged; marking done removes it.
  await apiPost(page, '/activities', {
    kind: 'email', description: 'Send Ada the overdue contract', occurred_at: '2026-11-25T10:00:00', contact_id: ada.id, follow_up_date: '2026-12-03',
  });
  await page.goto('/');
  const followUps = page.getByRole('region', { name: 'Follow-ups' });
  await expect(followUps.getByRole('row', { name: /Call Ada about the rollout plan/ })).toContainText('10 Dec');
  const overdue = followUps.getByRole('row', { name: /Send Ada the overdue contract/ });
  await expect(overdue).toContainText('4d overdue');
  await expect(overdue).toHaveAttribute('data-overdue', 'true');
  await followUps.getByRole('checkbox', { name: 'Mark done: Call Ada about the rollout plan' }).check();
  await expect(followUps.getByRole('row', { name: /Call Ada about the rollout plan/ })).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole('region', { name: 'Follow-ups' }).getByRole('row', { name: /Call Ada about the rollout plan/ })).toHaveCount(0);
});

test('an activity can be edited and deleted, but entries made by the app cannot', async ({ page }) => {
  const ada = await apiPost(page, '/contacts', { name: 'Edit Me' });
  const deal = await apiPost(page, '/deals', { name: 'Edit deal', stage: 'new', value: 10, contact_id: ada.id });
  await apiPost(page, `/deals/${deal.id}/move`, { stage: 'proposal' });
  await page.goto(`/contacts/${ada.id}`);
  await page.getByRole('button', { name: 'Log activity' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByText('Note', { exact: true }).click();
  await dialog.getByLabel(/What happened/).fill('First draft');
  await pick(page, /^Deal/, 'Edit deal');
  await dialog.getByRole('button', { name: 'Log activity' }).click();
  await expect(dialog).toBeHidden();

  const timeline = page.getByRole('list', { name: 'Timeline' });
  await timeline.getByRole('button', { name: 'Edit activity: First draft' }).click();
  await dialog.getByLabel(/What happened/).fill('Final wording');
  await dialog.getByRole('button', { name: 'Save changes' }).click();
  await expect(timeline).toContainText('Final wording');
  await expect(timeline).not.toContainText('First draft');

  const stageEntry = timeline.getByRole('listitem').filter({ hasText: 'Moved from New to Proposal' });
  await expect(stageEntry.getByRole('button', { name: /^(Edit|Delete) activity/ })).toHaveCount(0);

  await timeline.getByRole('button', { name: 'Delete activity: Final wording' }).click();
  await expect(page.getByText('Activity deleted')).toBeVisible();
  await expect(timeline).not.toContainText('Final wording');
});
