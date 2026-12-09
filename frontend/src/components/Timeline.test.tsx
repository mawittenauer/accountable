import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { Activity } from '../api/types';
import { mockApi, renderWithApp } from '../test/render';
import { Timeline } from './Timeline';

const entry = (over: Partial<Activity>): Activity => ({
  id: 1,
  kind: 'note',
  description: 'x',
  occurred_at: '2026-12-05T10:00:00',
  contact_id: 2,
  contact_name: 'Ada',
  deal_id: 3,
  deal_name: 'Fleet',
  follow_up_date: null,
  done: false,
  meta: null,
  ...over,
});

const ENTRIES = [
  entry({ id: 1, kind: 'note', description: 'A note' }),
  entry({ id: 2, kind: 'call', description: 'A call', follow_up_date: '2026-12-01' }),
  entry({ id: 3, kind: 'email', description: 'An email', follow_up_date: '2026-12-10' }),
  entry({ id: 4, kind: 'stage_change', description: 'Moved from New to Won' }),
  entry({ id: 5, kind: 'status_change', description: 'Became a customer', deal_id: null, deal_name: null }),
  entry({ id: 6, kind: 'call', description: 'Done call', follow_up_date: '2026-12-02', done: true }),
];

function setup() {
  const calls = mockApi({
    'GET /contacts/2/timeline': { items: ENTRIES, next_cursor: null },
    'PATCH /activities/2/done': { ...ENTRIES[1], done: true },
  });
  renderWithApp(<Timeline kind="contacts" id={2} />);
  return calls;
}

const row = (text: string) => screen.getByText(text).closest('li')!;

test('each kind of entry has its icon', async () => {
  setup();
  await screen.findByText('A note');
  expect(within(row('A note')).getByRole('img', { name: 'Note' })).toBeInTheDocument();
  expect(within(row('A call')).getByRole('img', { name: 'Call' })).toBeInTheDocument();
  expect(within(row('An email')).getByRole('img', { name: 'Email' })).toBeInTheDocument();
  expect(within(row('Moved from New to Won')).getByRole('img', { name: 'Stage change' })).toBeInTheDocument();
  expect(within(row('Became a customer')).getByRole('img', { name: 'Became a customer' })).toBeInTheDocument();
});

test('system entries have no edit or delete', async () => {
  setup();
  await screen.findByText('A note');
  expect(within(row('A note')).getByRole('button', { name: /Edit activity/ })).toBeInTheDocument();
  expect(within(row('A note')).getByRole('button', { name: /Delete activity/ })).toBeInTheDocument();
  for (const text of ['Moved from New to Won', 'Became a customer']) {
    expect(within(row(text)).queryByRole('button', { name: /Edit|Delete/ })).toBeNull();
  }
});

test('the follow-up chip and Mark done show', async () => {
  const user = userEvent.setup();
  const calls = setup();
  await screen.findByText('A note');
  expect(within(row('A call')).getByTestId('follow-up')).toHaveTextContent('Follow-up 6d overdue');
  expect(within(row('An email')).getByTestId('follow-up')).toHaveTextContent('Follow-up 10 Dec');
  expect(within(row('Done call')).getByTestId('follow-up')).toHaveTextContent('Follow-up done');
  expect(within(row('Done call')).queryByRole('button', { name: /Mark done/ })).toBeNull();
  expect(within(row('A note')).queryByTestId('follow-up')).toBeNull();
  await user.click(within(row('A call')).getByRole('button', { name: /Mark done/ }));
  await waitFor(() =>
    expect(calls.some((c) => c.method === 'PATCH' && c.url.pathname === '/api/activities/2/done')).toBe(true),
  );
});

test('links go to the related records', async () => {
  setup();
  await screen.findByText('A note');
  expect(within(row('A note')).getByRole('link', { name: 'Fleet' })).toHaveAttribute('href', '/deals/3');
  expect(within(row('A note')).queryByRole('link', { name: 'Ada' })).toBeNull(); // we're on Ada's page
});
