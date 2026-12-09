import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { App } from '../../App';
import { board, organization } from '../../test/fixtures';
import { mockApi, renderRoute } from '../../test/render';

const RESULTS = {
  organizations: [{ id: 1, name: 'Acme Ltd', detail: 'Retail' }],
  contacts: [{ id: 2, name: 'Ada Lovelace', detail: 'Acme Ltd' }],
  deals: [{ id: 3, name: 'Acme fleet', detail: 'Acme Ltd', stage: 'new' }],
};

/** The search box once the board has loaded (while loading, the page shows a placeholder top bar). */
async function searchBox() {
  await screen.findByRole('region', { name: 'Pipeline summary' });
  return screen.getByRole('combobox', { name: 'Search everything' });
}

const PAGES = {
  'GET /search': RESULTS,
  'GET /pipeline': board([]),
  'GET /organizations': { items: [organization()], total: 1 },
  'GET /contacts': { items: [], total: 0 },
  'GET /deals': { items: [], total: 0 },
};

test('Search everything lists matches of every kind and opens the one picked with the keyboard', async () => {
  const user = userEvent.setup();
  const calls = mockApi(PAGES);
  const { router } = renderRoute('/pipeline');
  await user.type(await searchBox(), 'acme');
  const results = await screen.findByRole('listbox', { name: 'Search results' });
  const options = await within(results).findAllByRole('option');
  expect(options.map((o) => o.textContent)).toEqual([
    expect.stringContaining('Acme Ltd'),
    expect.stringContaining('Ada Lovelace'),
    expect.stringContaining('Acme fleet'),
  ]);
  expect(calls.find((c) => c.url.pathname === '/api/search')!.url.searchParams.get('q')).toBe('acme');

  await user.keyboard('{ArrowDown}{ArrowDown}{ArrowUp}{Enter}');
  expect(router.state.location.pathname).toBe('/contacts/2');
});

test('Search everything opens a result that is clicked, and Escape clears it', async () => {
  const user = userEvent.setup();
  mockApi(PAGES);
  const { router } = renderRoute('/pipeline');
  const box = await searchBox();
  await user.type(box, 'acme');
  await user.click(await screen.findByRole('option', { name: /Acme fleet/ }));
  expect(router.state.location.pathname).toBe('/deals/3');

  await router.navigate('/pipeline');
  const again = await searchBox();
  await user.type(again, 'acme');
  await screen.findByRole('listbox', { name: 'Search results' });
  await user.keyboard('{Escape}');
  expect(again).toHaveValue('');
  expect(screen.queryByRole('listbox', { name: 'Search results' })).not.toBeInTheDocument();
});

test('a search with no matches says so', async () => {
  const user = userEvent.setup();
  mockApi({ ...PAGES, 'GET /search': { organizations: [], contacts: [], deals: [] } });
  renderRoute('/pipeline');
  await user.type(await searchBox(), 'zzz');
  expect(await screen.findByText('Nothing matches “zzz”')).toBeInTheDocument();
});

test('shortcuts: N adds on the current page, G then a letter moves, ? lists them', async () => {
  const user = userEvent.setup();
  mockApi(PAGES);
  const { router } = renderRoute('/organizations');
  await screen.findByRole('region', { name: 'organizations table' });

  await user.keyboard('n');
  expect(await screen.findByRole('dialog', { name: 'Add organization' })).toBeInTheDocument();
  await user.keyboard('{Escape}');
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());

  await user.keyboard('gc');
  expect(router.state.location.pathname).toBe('/contacts');

  await user.keyboard('?');
  expect(await screen.findByRole('dialog', { name: 'Keyboard shortcuts' })).toBeInTheDocument();
});

test('/ focuses the search box, and the rail’s ? opens the shortcuts', async () => {
  const user = userEvent.setup();
  mockApi(PAGES);
  renderRoute('/pipeline');
  const box = await searchBox();
  await user.keyboard('/');
  expect(box).toHaveFocus();
  box.blur();
  await user.click(screen.getByRole('button', { name: /shortcuts/i }));
  expect(await screen.findByRole('dialog', { name: 'Keyboard shortcuts' })).toBeInTheDocument();
});

test('an unknown address shows Not found', async () => {
  mockApi(PAGES);
  renderRoute('/nowhere');
  expect(await screen.findByText(/This page doesn’t exist/)).toBeInTheDocument();
});

test('the app opens on the dashboard', async () => {
  mockApi({ 'GET /dashboard': Response.json({ error: { code: 'x', message: 'Not now' } }, { status: 500 }) });
  render(<App />);
  expect(await screen.findByRole('link', { name: 'Dashboard' })).toHaveAttribute('aria-current', 'page');
});
