import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { activity, contact, deal, organization, timeline } from '../../test/fixtures';
import { mockApi, renderRoute } from '../../test/render';

test('the table lists organizations, with websites as links', async () => {
  mockApi({
    'GET /organizations': { items: [organization(), organization({ id: 4, name: 'Bolt', website: null })], total: 2 },
  });
  renderRoute('/organizations');
  const table = await screen.findByRole('region', { name: 'organizations table' });
  expect(await within(table).findByText('Acme Ltd')).toBeInTheDocument();
  expect(within(table).getByRole('link', { name: 'acme.example' })).toHaveAttribute('href', 'https://acme.example');
  expect(within(table).getByText('Bolt')).toBeInTheDocument();
});

test('Add organization opens the form', async () => {
  const user = userEvent.setup();
  mockApi({ 'GET /organizations': { items: [], total: 0 } });
  renderRoute('/organizations');
  await user.click(await screen.findByRole('button', { name: 'Add organization' }));
  expect(await screen.findByRole('dialog', { name: 'Add organization' })).toBeInTheDocument();
});

test('a row menu edits and deletes its organization', async () => {
  const user = userEvent.setup();
  mockApi({
    'GET /organizations': { items: [organization()], total: 1 },
    'GET /organizations/1/delete-impact': { name: 'Acme Ltd', counts: {}, summary: 'It has no contacts or deals.' },
  });
  renderRoute('/organizations');
  await user.click(await screen.findByRole('button', { name: 'Actions for Acme Ltd' }));
  await user.click(await screen.findByRole('menuitem', { name: /Edit/ }));
  expect(await screen.findByRole('dialog', { name: 'Edit organization' })).toBeInTheDocument();
  expect(screen.getByLabelText(/Name/)).toHaveValue('Acme Ltd');
  await user.click(screen.getByRole('button', { name: 'Cancel' }));

  await user.click(screen.getByRole('button', { name: 'Actions for Acme Ltd' }));
  await user.click(await screen.findByRole('menuitem', { name: /Delete/ }));
  expect(await screen.findByRole('alertdialog', { name: 'Delete Acme Ltd?' })).toHaveTextContent(
    'It has no contacts or deals.',
  );
});

const DETAIL = {
  ...organization({ notes: 'Prefers email' }),
  contacts: [contact({ status: 'customer' })],
  deals: [deal({ is_late: true, close_date: '2026-11-30' })],
};

test('its page shows details, contacts, deals and the timeline', async () => {
  mockApi({
    'GET /organizations/1': DETAIL,
    'GET /organizations/1/timeline': timeline(activity()),
  });
  renderRoute('/organizations/1');
  expect(await screen.findByRole('heading', { level: 1, name: 'Acme Ltd' })).toBeInTheDocument();
  const details = screen.getByRole('region', { name: 'Details' });
  expect(within(details).getByText('Retail')).toBeInTheDocument();
  expect(within(details).getByText('Prefers email')).toBeInTheDocument();

  const contacts = screen.getByRole('region', { name: 'Contacts' });
  expect(within(contacts).getByRole('link', { name: 'Ada Lovelace' })).toHaveAttribute('href', '/contacts/2');
  expect(within(contacts).getByText('Customer')).toBeInTheDocument();

  const deals = screen.getByRole('region', { name: 'Deals' });
  expect(within(deals).getByRole('link', { name: 'Fleet renewal' })).toHaveAttribute('href', '/deals/3');
  expect(within(deals).getByText('Late')).toBeInTheDocument();

  expect(await screen.findByText('Talked through pricing')).toBeInTheDocument();
});

test('an organization with no contacts or deals says so', async () => {
  mockApi({
    'GET /organizations/1': { ...organization({ website: null, industry: null }), contacts: [], deals: [] },
    'GET /organizations/1/timeline': timeline(),
  });
  renderRoute('/organizations/1');
  expect(await screen.findByText('No contacts yet.')).toBeInTheDocument();
  expect(screen.getByText('No deals yet.')).toBeInTheDocument();
});

test('adding a contact from its page starts with the organization filled in', async () => {
  const user = userEvent.setup();
  mockApi({ 'GET /organizations/1': DETAIL, 'GET /organizations/1/timeline': timeline() });
  renderRoute('/organizations/1');
  await user.click(await screen.findByRole('button', { name: 'Add contact' }));
  const dialog = await screen.findByRole('dialog', { name: 'Add contact' });
  expect(within(dialog).getByLabelText('Organization')).toHaveTextContent('Acme Ltd');
});

test('deleting it from its page goes back to the table', async () => {
  const user = userEvent.setup();
  const calls = mockApi({
    'GET /organizations/1': DETAIL,
    'GET /organizations/1/timeline': timeline(),
    'GET /organizations/1/delete-impact': {
      name: 'Acme Ltd',
      counts: { contacts: 1, deals: 1 },
      summary: 'Its 1 contact and 1 deal will be kept without an organization.',
    },
    'DELETE /organizations/1': () => new Response(null, { status: 204 }),
    'GET /organizations': { items: [], total: 0 },
  });
  const { router } = renderRoute('/organizations/1');
  await user.click(await screen.findByRole('button', { name: 'Delete organization' }));
  const confirm = await screen.findByRole('alertdialog');
  expect(await within(confirm).findByTestId('delete-summary')).toHaveTextContent('Its 1 contact and 1 deal');
  await user.click(within(confirm).getByRole('button', { name: 'Delete organization' }));
  await waitFor(() => expect(router.state.location.pathname).toBe('/organizations'));
  expect(calls.some((c) => c.method === 'DELETE')).toBe(true);
});

test('an organization that is gone shows Not found', async () => {
  mockApi({});
  renderRoute('/organizations/99');
  expect(await screen.findByText(/This organization doesn’t exist/)).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Go to the dashboard' })).toHaveAttribute('href', '/');
});
