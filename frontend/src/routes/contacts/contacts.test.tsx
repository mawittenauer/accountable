import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { activity, contact, deal, timeline } from '../../test/fixtures';
import { mockApi, renderRoute } from '../../test/render';

test('the table lists contacts with their organization and status', async () => {
  mockApi({
    'GET /contacts': { items: [contact(), contact({ id: 5, name: 'Lone Ranger', organization_id: null })], total: 2 },
  });
  renderRoute('/contacts');
  const table = await screen.findByRole('region', { name: 'contacts table' });
  expect(await within(table).findByRole('link', { name: 'Acme Ltd' })).toHaveAttribute('href', '/organizations/1');
  expect(within(table).getByText('Lone Ranger')).toBeInTheDocument();
  expect(within(table).getAllByText('Lead', { selector: 'td *' })).toHaveLength(2);
});

test('the status filter asks the API for that status, and adds new contacts at it', async () => {
  const user = userEvent.setup();
  const calls = mockApi({ 'GET /contacts': { items: [], total: 0 } });
  renderRoute('/contacts');
  const filters = await screen.findByRole('group', { name: 'Filter by status' });
  await user.click(within(filters).getByRole('button', { name: 'Customer' }));
  await waitFor(() => expect(calls.at(-1)!.url.searchParams.get('status')).toBe('customer'));
  expect(within(filters).getByRole('button', { name: 'Customer' })).toHaveAttribute('aria-pressed', 'true');

  await user.click(screen.getByRole('button', { name: 'Add contact' }));
  expect(await screen.findByLabelText('Status')).toHaveValue('customer');
});

const DETAIL = { ...contact(), deals: [deal()] };

test('a contact’s page links their organization, email and deals', async () => {
  mockApi({ 'GET /contacts/2': DETAIL, 'GET /contacts/2/timeline': timeline(activity()) });
  renderRoute('/contacts/2');
  const details = await screen.findByRole('region', { name: 'Details' });
  expect(within(details).getByRole('link', { name: 'Acme Ltd' })).toHaveAttribute('href', '/organizations/1');
  expect(within(details).getByRole('link', { name: 'ada@acme.example' })).toHaveAttribute(
    'href',
    'mailto:ada@acme.example',
  );
  expect(within(details).getByText('Buyer')).toBeInTheDocument();
  const deals = screen.getByRole('region', { name: 'Deals' });
  expect(within(deals).getByRole('link', { name: 'Fleet renewal' })).toBeInTheDocument();
  expect(await screen.findByText('Talked through pricing')).toBeInTheDocument();
});

test('adding a deal from a contact starts with them and their organization', async () => {
  const user = userEvent.setup();
  mockApi({ 'GET /contacts/2': DETAIL, 'GET /contacts/2/timeline': timeline() });
  renderRoute('/contacts/2');
  const deals = await screen.findByRole('region', { name: 'Deals' });
  await user.click(within(deals).getByRole('button', { name: 'Add deal' }));
  const dialog = await screen.findByRole('dialog', { name: 'Add deal' });
  expect(within(dialog).getByLabelText('Main contact')).toHaveTextContent('Ada Lovelace');
  expect(within(dialog).getByLabelText('Organization')).toHaveTextContent('Acme Ltd');
});

test('Log activity on a contact’s page starts with the contact', async () => {
  const user = userEvent.setup();
  mockApi({ 'GET /contacts/2': DETAIL, 'GET /contacts/2/timeline': timeline() });
  renderRoute('/contacts/2');
  await user.click(await screen.findByRole('button', { name: 'Log activity' }));
  const dialog = await screen.findByRole('dialog', { name: 'Log activity' });
  expect(within(dialog).getByLabelText('Contact')).toHaveTextContent('Ada Lovelace');
});

test('a contact without details shows dashes, and Edit opens their form', async () => {
  const user = userEvent.setup();
  mockApi({
    'GET /contacts/2': { ...contact({ email: null, phone: null, job_title: null, organization_id: null }), deals: [] },
    'GET /contacts/2/timeline': timeline(),
  });
  renderRoute('/contacts/2');
  const details = await screen.findByRole('region', { name: 'Details' });
  expect(within(details).getAllByText('—')).toHaveLength(4);
  await user.click(screen.getByRole('button', { name: 'Edit' }));
  expect(await screen.findByRole('dialog', { name: 'Edit contact' })).toBeInTheDocument();
});

test('a contact that is gone shows Not found', async () => {
  mockApi({});
  renderRoute('/contacts/99');
  expect(await screen.findByText(/This contact doesn’t exist/)).toBeInTheDocument();
});
