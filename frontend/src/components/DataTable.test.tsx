import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { Organization } from '../api/types';
import { mockApi, renderWithApp } from '../test/render';
import { DataTable, SEARCH_DELAY_MS, TableSearch, type Col } from './DataTable';

const org = (id: number, name: string): Organization => ({
  id,
  name,
  website: null,
  industry: 'Retail',
  notes: null,
  contact_count: 0,
  deal_count: 0,
  created_at: '',
  updated_at: '',
});

const columns: Col<Organization>[] = [
  { id: 'name', header: 'Name', sort: 'name', cell: (o) => o.name },
  { id: 'industry', header: 'Industry', sort: 'industry', cell: (o) => o.industry },
];

function Table() {
  return (
    <>
      <TableSearch noun="organizations" />
      <DataTable
        kind="organizations"
        columns={columns}
        noun={{ one: 'organization', many: 'organizations' }}
        defaultSort="name"
        onAdd={() => {}}
        onEdit={() => {}}
        onDelete={() => {}}
      />
    </>
  );
}

function setup(items = [org(1, 'Acme'), org(2, 'Beta')], route = '/organizations') {
  const calls = mockApi({
    'GET /organizations': (url: URL) => {
      const q = url.searchParams.get('q');
      const found = q ? items.filter((i) => i.name.toLowerCase().includes(q.toLowerCase())) : items;
      return { items: found, total: found.length };
    },
  });
  const app = renderWithApp(<Table />, { path: '/organizations', route });
  return { calls, ...app };
}

const lists = (calls: ReturnType<typeof mockApi>) => calls.filter((c) => c.url.pathname === '/api/organizations');

test('search waits before filtering', async () => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  const { calls, router } = setup();
  await screen.findByText('Acme');
  const before = lists(calls).length;
  fireEvent.change(screen.getByLabelText('Search organizations'), { target: { value: 'ac' } });
  await act(() => vi.advanceTimersByTimeAsync(SEARCH_DELAY_MS - 50));
  expect(lists(calls).length).toBe(before);
  expect(router.state.location.search).toBe('');
  await act(() => vi.advanceTimersByTimeAsync(100));
  await waitFor(() => expect(router.state.location.search).toBe('?q=ac'));
  await waitFor(() => expect(lists(calls).at(-1)!.url.searchParams.get('q')).toBe('ac'));
  vi.useRealTimers();
});

test('clicking a heading sorts, and clicking again reverses', async () => {
  const user = userEvent.setup();
  const { calls, router } = setup();
  await screen.findByText('Acme');
  await user.click(screen.getByRole('button', { name: 'Industry' }));
  await waitFor(() => expect(lists(calls).at(-1)!.url.search).toContain('sort=industry&dir=asc'));
  expect(screen.getByRole('columnheader', { name: /Industry/ })).toHaveAttribute('aria-sort', 'ascending');
  await user.click(screen.getByRole('button', { name: 'Industry' }));
  await waitFor(() => expect(lists(calls).at(-1)!.url.search).toContain('sort=industry&dir=desc'));
  expect(router.state.location.search).toBe('?sort=industry&dir=desc');
});

test('search, sort and page are read from the URL', async () => {
  const items = Array.from({ length: 3 }, (_, i) => org(i + 1, `Org ${i}`));
  const { calls } = setup(items, '/organizations?q=org&sort=industry&dir=desc&page=2');
  await waitFor(() => expect(lists(calls).length).toBeGreaterThan(0));
  const params = lists(calls)[0].url.searchParams;
  expect(params.get('q')).toBe('org');
  expect(params.get('sort')).toBe('industry');
  expect(params.get('dir')).toBe('desc');
  expect(params.get('page')).toBe('2');
  expect(screen.getByLabelText('Search organizations')).toHaveValue('org');
});

test('the empty state shows, with a way forward', async () => {
  const user = userEvent.setup();
  const { router } = setup([org(1, 'Acme')], '/organizations?q=smth');
  expect(await screen.findByText('No organizations match “smth”.')).toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Clear search' }));
  await waitFor(() => expect(router.state.location.search).toBe(''));
  expect(await screen.findByText('Acme')).toBeInTheDocument();
});

test('an empty table offers to add the first record', async () => {
  setup([]);
  expect(await screen.findByText('No organizations yet.')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Add organization' })).toBeInTheDocument();
});
