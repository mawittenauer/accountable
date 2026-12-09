import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { activity, deal, timeline } from '../../test/fixtures';
import { mockApi, renderRoute } from '../../test/render';

test('the table shows each deal’s links, stage, value and a late flag', async () => {
  mockApi({
    'GET /deals': {
      items: [
        deal({ is_late: true, close_date: '2026-11-30' }),
        deal({ id: 4, name: 'Solo', organization_id: null, contact_id: null }),
      ],
      total: 2,
    },
  });
  renderRoute('/deals');
  const table = await screen.findByRole('region', { name: 'deals table' });
  const late = (await within(table).findByText('Fleet renewal')).closest('tr')!;
  expect(within(late).getByText('Late')).toBeInTheDocument();
  expect(within(late).getByRole('link', { name: 'Acme Ltd' })).toHaveAttribute('href', '/organizations/1');
  expect(within(late).getByRole('link', { name: 'Ada Lovelace' })).toHaveAttribute('href', '/contacts/2');
  expect(within(late).getByText('40%')).toBeInTheDocument();
  expect(within(table).getByText('Solo').closest('tr')!.querySelectorAll('a')).toHaveLength(0);
});

test('Late only and the stage picker filter through the API', async () => {
  const user = userEvent.setup();
  const calls = mockApi({ 'GET /deals': { items: [], total: 0 } });
  renderRoute('/deals');
  const last = () => calls.filter((c) => c.url.pathname === '/api/deals').at(-1)!.url.searchParams;

  await user.click(await screen.findByRole('button', { name: /Late only/ }));
  await waitFor(() => expect(last().get('late')).toBe('true'));

  await user.selectOptions(screen.getByRole('combobox', { name: 'Stage' }), 'won');
  await waitFor(() => expect(last().get('stage')).toBe('won'));
  expect(last().get('late')).toBeNull();

  await user.click(screen.getByRole('button', { name: 'Add deal' }));
  expect(await screen.findByLabelText(/^Stage/, { selector: 'select#f-stage' })).toHaveValue('won');
  await user.click(screen.getByRole('button', { name: 'Cancel' }));

  await user.click(screen.getByRole('button', { name: 'All deals' }));
  await waitFor(() => expect(last().get('stage')).toBeNull());
});

test('an open deal’s page shows its expected revenue and when it is late', async () => {
  mockApi({
    'GET /deals/3': deal({ is_late: true, close_date: '2026-11-30' }),
    'GET /deals/3/timeline': timeline(activity()),
  });
  renderRoute('/deals/3');
  const details = await screen.findByRole('region', { name: 'Details' });
  expect(within(details).getByText('Expected revenue')).toBeInTheDocument();
  expect(within(details).getByText('Expected close')).toBeInTheDocument();
  expect(within(details).getByText(/· late/)).toBeInTheDocument();
  expect(within(details).getByRole('link', { name: 'Ada Lovelace' })).toHaveAttribute('href', '/contacts/2');
  expect(await screen.findByText('Talked through pricing')).toBeInTheDocument();
});

test('a won deal’s page shows when it closed, without expected revenue', async () => {
  mockApi({
    'GET /deals/3': deal({ stage: 'won', close_date: '2026-12-01', organization_id: null, contact_id: null }),
    'GET /deals/3/timeline': timeline(),
  });
  renderRoute('/deals/3');
  const details = await screen.findByRole('region', { name: 'Details' });
  expect(within(details).getByText('Closed on')).toBeInTheDocument();
  expect(within(details).queryByText('Expected revenue')).not.toBeInTheDocument();
});

test('Log activity on a deal’s page starts with the deal, and Edit opens its form', async () => {
  const user = userEvent.setup();
  mockApi({ 'GET /deals/3': deal(), 'GET /deals/3/timeline': timeline() });
  renderRoute('/deals/3');
  await user.click(await screen.findByRole('button', { name: 'Log activity' }));
  const dialog = await screen.findByRole('dialog', { name: 'Log activity' });
  expect(within(dialog).getByLabelText('Deal')).toHaveTextContent('Fleet renewal');
  await user.click(within(dialog).getByRole('button', { name: 'Cancel' }));
  await user.click(screen.getByRole('button', { name: 'Edit' }));
  expect(await screen.findByRole('dialog', { name: 'Edit deal' })).toBeInTheDocument();
});

test('deleting a deal from its page goes back to Deals', async () => {
  const user = userEvent.setup();
  mockApi({
    'GET /deals/3': deal(),
    'GET /deals/3/timeline': timeline(),
    'GET /deals/3/delete-impact': { name: 'Fleet renewal', counts: {}, summary: 'Its 2 activities will be deleted.' },
    'DELETE /deals/3': () => new Response(null, { status: 204 }),
    'GET /deals': { items: [], total: 0 },
  });
  const { router } = renderRoute('/deals/3');
  await user.click(await screen.findByRole('button', { name: 'Delete deal' }));
  const confirm = await screen.findByRole('alertdialog', { name: 'Delete Fleet renewal?' });
  await user.click(within(confirm).getByRole('button', { name: 'Delete deal' }));
  await waitFor(() => expect(router.state.location.pathname).toBe('/deals'));
});

test('a deal that is gone shows Not found', async () => {
  mockApi({});
  renderRoute('/deals/99');
  expect(await screen.findByText(/This deal doesn’t exist/)).toBeInTheDocument();
});
