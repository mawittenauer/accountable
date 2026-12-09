import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { Dashboard as Data } from '../../api/types';
import { mockApi, renderWithApp } from '../../test/render';
import { Dashboard, greeting } from './Dashboard';

const months = Array.from({ length: 12 }, (_, i) => ({
  month: `2026-${String(i + 1).padStart(2, '0')}`,
  won_count: i === 9 ? 4 : 1,
  won_value: i === 9 ? 94000 : 20000,
  lost_count: i % 2,
  lost_value: 1000,
  to_date: i === 11,
}));

const activity = {
  contact_id: 2,
  contact_name: 'Lena Moreau',
  deal_id: 3,
  deal_name: 'Compliance reporting',
  done: false,
  meta: null,
  occurred_at: '2026-12-07T09:00:00',
};

const DATA: Data = {
  today: '2026-12-07',
  pipeline: { open_count: 21, open_value: 869800, expected: 332160, late_count: 4 },
  won_this_month: { count: 2, value: 31000 },
  win_rate: { won: 20, lost: 8, rate: 0.7143 },
  monthly: months,
  funnel: [
    { stage: 'new', count: 96, value: 1920000, share: 1 },
    { stage: 'qualified', count: 71, value: 1400000, share: 0.73 },
    { stage: 'proposal', count: 52, value: 1020000, share: 0.53 },
    { stage: 'negotiation', count: 44, value: 812000, share: 0.42 },
    { stage: 'won', count: 37, value: 725000, share: 0.38 },
  ],
  open_by_stage: [
    { stage: 'new', count: 6, value: 145000, expected: 14500 },
    { stage: 'qualified', count: 5, value: 188300, expected: 37660 },
    { stage: 'proposal', count: 5, value: 265500, expected: 106200 },
    { stage: 'negotiation', count: 5, value: 271000, expected: 173800 },
  ],
  follow_ups: {
    overdue: [
      {
        ...activity,
        id: 10,
        kind: 'email',
        description: 'Send revised pricing',
        follow_up_date: '2026-11-30',
        days: -7,
      },
    ],
    upcoming: [
      { ...activity, id: 11, kind: 'call', description: 'Book site visit', follow_up_date: '2026-12-11', days: 4 },
    ],
    overdue_count: 1,
    upcoming_count: 1,
  },
  recent: [
    {
      ...activity,
      id: 20,
      kind: 'stage_change',
      description: 'Moved from Proposal to Negotiation',
      deal_name: 'Risk dashboard',
      follow_up_date: null,
    },
    {
      ...activity,
      id: 21,
      kind: 'status_change',
      description: 'Became a customer',
      contact_name: 'Ravi Chen',
      deal_id: null,
      deal_name: null,
      follow_up_date: null,
    },
  ],
};

function setup() {
  let data = DATA;
  const calls = mockApi({
    'GET /dashboard': () => data,
    'PATCH /activities/10/done': () => {
      data = { ...DATA, follow_ups: { ...DATA.follow_ups, overdue: [], overdue_count: 0 } };
      return { id: 10, done: true };
    },
  });
  renderWithApp(<Dashboard />);
  return calls;
}

test('the summary band shows the API figures', async () => {
  setup();
  expect(await screen.findByTestId('figure-open')).toHaveTextContent('$869,800USD');
  expect(screen.getByTestId('figure-open')).toHaveTextContent('21 open deals · 4 late');
  expect(screen.getByTestId('figure-expected')).toHaveTextContent('$332,160');
  expect(screen.getByTestId('figure-won')).toHaveTextContent('$31k');
  expect(screen.getByTestId('figure-rate')).toHaveTextContent('71%');
  expect(screen.getByText('Monday 7 December 2026')).toBeInTheDocument();
});

test('greeting follows the time of day', () => {
  expect(greeting(9)).toBe('Good morning.');
  expect(greeting(14)).toBe('Good afternoon.');
  expect(greeting(20)).toBe('Good evening.');
});

test('the funnel and open-by-stage panels show their figures', async () => {
  setup();
  const funnel = await screen.findByRole('region', { name: 'Pipeline funnel' });
  expect(within(funnel).getByText('96 deals')).toBeInTheDocument();
  expect(within(funnel).getByText('$1.92M')).toBeInTheDocument();
  expect(within(funnel).getByText('38%')).toBeInTheDocument();
  const open = screen.getByRole('region', { name: 'Open by stage' });
  expect(within(open).getByText('$271k')).toBeInTheDocument();
  expect(within(open).getByText('$332k')).toBeInTheDocument();
  expect(within(open).getByRole('link')).toHaveAttribute('href', '/pipeline');
});

test('overdue follow-ups are flagged and come first', async () => {
  setup();
  const panel = await screen.findByRole('region', { name: 'Follow-ups' });
  expect(within(panel).getByTestId('follow-up-counts')).toHaveTextContent('1 overdue · 1 in the next 7 days');
  const rows = within(panel).getAllByRole('row').slice(1);
  expect(rows[0]).toHaveTextContent('Send revised pricing');
  expect(rows[0]).toHaveAttribute('data-overdue', 'true');
  expect(within(rows[0]).getByText('7d overdue')).toHaveClass('text-raspberry-deep');
  expect(rows[1]).toHaveTextContent('11 Dec');
  expect(rows[1]).not.toHaveAttribute('data-overdue');
});

test('marking a follow-up done removes it at once', async () => {
  const user = userEvent.setup();
  const calls = setup();
  await user.click(await screen.findByRole('checkbox', { name: 'Mark done: Send revised pricing' }));
  await waitFor(() => expect(screen.queryByText('Send revised pricing')).toBeNull());
  expect(calls.some((c) => c.method === 'PATCH' && c.url.pathname === '/api/activities/10/done')).toBe(true);
});

test('recent activity includes system entries, worded for the dashboard', async () => {
  setup();
  const panel = await screen.findByRole('region', { name: 'Recent activity' });
  expect(within(panel).getByText('Risk dashboard moved from Proposal to Negotiation')).toBeInTheDocument();
  expect(within(panel).getByText('Ravi Chen became a customer')).toBeInTheDocument();
});

test.each(['Revenue won, last 12 months', 'Pipeline funnel', 'Deals won and lost', 'Open by stage'])(
  '%s has a table view',
  async (name) => {
    const user = userEvent.setup();
    setup();
    const panel = await screen.findByRole('region', { name });
    await user.click(within(panel).getByRole('button', { name: 'Table' }));
    const table = within(panel).getByRole('table');
    expect(within(table).getAllByRole('row').length).toBeGreaterThan(4);
    if (name.startsWith('Revenue')) expect(table).toHaveTextContent('October 2026$94,0004');
    if (name === 'Deals won and lost') expect(table).toHaveTextContent('December 2026');
  },
);
