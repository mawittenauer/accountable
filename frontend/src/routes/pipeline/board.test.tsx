import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { board, deal } from '../../test/fixtures';
import { mockApi, renderRoute } from '../../test/render';

const DEALS = [
  deal({ id: 1, name: 'Late one', stage: 'new', value: 60000, is_late: true, close_date: '2026-11-20' }),
  deal({ id: 2, name: 'This month', stage: 'new', value: 8000, close_date: '2026-12-15' }),
  deal({ id: 3, name: 'Next year', stage: 'proposal', value: 20000, close_date: '2027-02-01' }),
  deal({ id: 4, name: 'Closed', stage: 'won', value: 30000, close_date: '2026-12-01' }),
];

const column = (stage: string) => screen.getByRole('region', { name: `${stage} column` });
const cards = (stage: string) => within(column(stage)).queryAllByRole('button', { name: /^(?!Add deal)/ });

test('the board shows every column, its deals and the open totals', async () => {
  mockApi({ 'GET /pipeline': board(DEALS, { won: 31 }) });
  renderRoute('/pipeline');
  const summary = await screen.findByRole('region', { name: 'Pipeline summary' });
  const openCount = within(summary).getByTestId('open-count');
  expect(openCount.firstChild).toHaveTextContent('3');
  expect(openCount).toHaveTextContent('1 late');
  expect(within(summary).getByRole('list', { name: 'Open stages' })).toHaveTextContent('New · 2');

  expect(cards('New').map((c) => c.getAttribute('aria-label'))).toEqual(['Late one, late', 'This month']);
  expect(within(column('New')).getByTestId('column-count')).toHaveTextContent('2');
  expect(within(column('Qualified')).getByText('Drop a deal here')).toBeInTheDocument();
  expect(within(column('Won')).getByRole('link', { name: '31 more in Deals' })).toHaveAttribute(
    'href',
    '/deals?stage=won&sort=close_date&dir=desc',
  );
  expect(within(column('Won')).queryByRole('button', { name: /Add deal/ })).not.toBeInTheDocument();
});

test('quick filters narrow the cards, and clicking one again shows them all', async () => {
  const user = userEvent.setup();
  mockApi({ 'GET /pipeline': board(DEALS) });
  renderRoute('/pipeline');
  const filters = await screen.findByRole('group', { name: 'Quick filters' });

  await user.click(within(filters).getByRole('button', { name: /Late only/ }));
  expect(cards('New')).toHaveLength(1);
  expect(cards('Proposal')).toHaveLength(0);

  await user.click(within(filters).getByRole('button', { name: 'Closing this month' }));
  expect(cards('New').map((c) => c.getAttribute('aria-label'))).toEqual(['This month']);

  await user.click(within(filters).getByRole('button', { name: 'Over $50k' }));
  expect(cards('New').map((c) => c.getAttribute('aria-label'))).toEqual(['Late one, late']);

  await user.click(within(filters).getByRole('button', { name: 'Over $50k' }));
  expect(cards('New')).toHaveLength(2);
  expect(cards('Proposal')).toHaveLength(1);
});

test('a column’s + adds a deal at that stage', async () => {
  const user = userEvent.setup();
  mockApi({ 'GET /pipeline': board(DEALS) });
  renderRoute('/pipeline');
  await user.click(await screen.findByRole('button', { name: 'Add deal in Proposal' }));
  const dialog = await screen.findByRole('dialog', { name: 'Add deal' });
  expect(within(dialog).getByLabelText(/^Stage/)).toHaveValue('proposal');
});

test('clicking a card, or Enter on it, opens the deal', async () => {
  const user = userEvent.setup();
  mockApi({ 'GET /pipeline': board(DEALS), 'GET /deals/3': deal(), 'GET /deals/3/timeline': { items: [] } });
  const { router } = renderRoute('/pipeline');
  await user.click(await screen.findByRole('button', { name: 'Next year' }));
  expect(router.state.location.pathname).toBe('/deals/3');

  await router.navigate('/pipeline');
  (await screen.findByRole('button', { name: 'Next year' })).focus();
  await user.keyboard('{Enter}');
  expect(router.state.location.pathname).toBe('/deals/3');
});

test('a board that fails to load says so', async () => {
  mockApi({ 'GET /pipeline': Response.json({ error: { code: 'boom', message: 'Server down' } }, { status: 500 }) });
  renderRoute('/pipeline');
  expect(await screen.findByText('Couldn’t load the board.')).toBeInTheDocument();
  expect(screen.getByText('Server down')).toBeInTheDocument();
});
