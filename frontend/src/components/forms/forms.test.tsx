import { fireEvent, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { mockApi, renderWithApp } from '../../test/render';
import { activity } from '../../test/fixtures';
import { useDialogs } from '../RecordDialog';
import { ActivityForm } from './ActivityForm';
import { ContactForm } from './ContactForm';
import { DealForm } from './DealForm';
import { OrganizationForm } from './OrganizationForm';

const saved = (body: unknown) => () => Response.json({ id: 1, ...(body as object) }, { status: 201 });

test('required fields are marked and checked', async () => {
  const user = userEvent.setup();
  const calls = mockApi({ 'POST /deals': saved({}) });
  renderWithApp(<DealForm onDone={() => {}} />);
  expect(screen.getByLabelText(/Name/)).toHaveAttribute('aria-required', 'true');
  expect(screen.getByLabelText(/Stage/)).toHaveAttribute('aria-required', 'true');
  expect(screen.getByLabelText(/Value \(USD\)/)).toHaveAttribute('aria-required', 'true');
  expect(screen.getByLabelText(/Close date/)).not.toHaveAttribute('aria-required');
  await user.click(screen.getByRole('button', { name: 'Add deal' }));
  expect(await screen.findByText('Enter a name')).toBeInTheDocument();
  expect(screen.getByText('Enter a value')).toBeInTheDocument();
  expect(screen.getByLabelText(/Name/)).toHaveAttribute('aria-invalid', 'true');
  expect(calls.filter((c) => c.method === 'POST')).toHaveLength(0);
});

test('each form saves with only its required fields', async () => {
  const user = userEvent.setup();
  const calls = mockApi({ 'POST /organizations': saved({}), 'POST /contacts': saved({}) });
  const done = vi.fn();
  const { unmount } = renderWithApp(<OrganizationForm onDone={done} />);
  await user.type(screen.getByLabelText(/Name/), 'Acme');
  await user.click(screen.getByRole('button', { name: 'Add organization' }));
  await waitFor(() => expect(done).toHaveBeenCalled());
  expect(calls.find((c) => c.method === 'POST')!.body).toEqual({
    name: 'Acme',
    website: null,
    industry: null,
    notes: null,
  });
  unmount();
  renderWithApp(<ContactForm onDone={done} />);
  await user.type(screen.getByLabelText(/Name/), 'Ada');
  await user.click(screen.getByRole('button', { name: 'Add contact' }));
  await waitFor(() => expect(calls.filter((c) => c.method === 'POST')).toHaveLength(2));
  expect(calls.at(-1)!.body).toMatchObject({ name: 'Ada', status: 'lead', organization_id: null });
});

function OpenDialog({ kind }: { kind: 'organizations' | 'activities' }) {
  const dialogs = useDialogs();
  return (
    <button type="button" onClick={() => dialogs.open({ kind })}>
      Open
    </button>
  );
}

test('Ctrl/⌘+Enter saves the open form', async () => {
  const user = userEvent.setup();
  const calls = mockApi({ 'POST /organizations': saved({}) });
  renderWithApp(<OpenDialog kind="organizations" />);
  for (const combo of [{ ctrlKey: true }, { metaKey: true }]) {
    await user.click(screen.getByRole('button', { name: 'Open' }));
    await user.type(await screen.findByLabelText(/Name/), 'Keyboard Ltd');
    fireEvent.keyDown(screen.getByLabelText(/Name/), { key: 'Enter', ...combo });
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  }
  expect(calls.filter((c) => c.method === 'POST')).toHaveLength(2);
});

test('a form dialog opens with its first field focused', async () => {
  const user = userEvent.setup();
  mockApi({});
  renderWithApp(<OpenDialog kind="activities" />);
  await user.click(screen.getByRole('button', { name: 'Open' }));
  await waitFor(() => expect(screen.getByLabelText(/What happened/)).toHaveFocus());
});

test('server field errors show next to their field', async () => {
  const user = userEvent.setup();
  mockApi({
    'POST /organizations': () =>
      Response.json(
        { error: { code: 'validation', message: 'x', fields: { website: 'Enter a web address like example.com' } } },
        { status: 422 },
      ),
  });
  renderWithApp(<OrganizationForm onDone={() => {}} />);
  await user.type(screen.getByLabelText(/Name/), 'Acme');
  await user.click(screen.getByRole('button', { name: 'Add organization' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('Enter a web address like example.com');
  expect(screen.getByLabelText(/Website/)).toHaveAttribute('aria-invalid', 'true');
});

test('a new stage brings its usual probability', async () => {
  const user = userEvent.setup();
  mockApi({});
  renderWithApp(<DealForm onDone={() => {}} />);
  expect(screen.getByLabelText(/Probability/)).toHaveValue('10');
  await user.selectOptions(screen.getByLabelText(/Stage/), 'negotiation');
  expect(screen.getByLabelText(/Probability/)).toHaveValue('60');
});

test('picking a contact suggests their organization', async () => {
  const user = userEvent.setup();
  const calls = mockApi({
    'GET /contacts': {
      items: [{ id: 7, name: 'Ada Lovelace', organization_id: 3, organization_name: 'Analytical Engines' }],
      total: 1,
    },
    'POST /deals': saved({}),
  });
  renderWithApp(<DealForm onDone={() => {}} />);
  await user.click(screen.getByRole('button', { name: /Main contact/ }));
  await user.click(await screen.findByRole('option', { name: /Ada Lovelace/ }));
  expect(screen.getByRole('button', { name: /^Organization/ })).toHaveTextContent('Analytical Engines');
  await user.type(screen.getByLabelText(/Name/), 'Engine order');
  await user.type(screen.getByLabelText(/Value/), '12500');
  await user.click(screen.getByRole('button', { name: 'Add deal' }));
  await waitFor(() => expect(calls.some((c) => c.method === 'POST')).toBe(true));
  expect(calls.find((c) => c.method === 'POST')!.body).toMatchObject({
    contact_id: 7,
    organization_id: 3,
    value: 12500,
    stage: 'new',
    probability: 10,
  });
});

test('an activity needs a contact or a deal', async () => {
  const user = userEvent.setup();
  mockApi({});
  renderWithApp(<ActivityForm onDone={() => {}} />);
  await user.type(screen.getByLabelText(/What happened/), 'Called');
  await user.click(screen.getByRole('button', { name: 'Log activity' }));
  expect(await screen.findByText('Choose a contact or a deal')).toBeInTheDocument();
});

test('logging an activity from a deal sends the deal', async () => {
  const user = userEvent.setup();
  const calls = mockApi({ 'POST /activities': saved({}) });
  renderWithApp(<ActivityForm defaults={{ deal_id: 4, deal_name: 'Fleet' }} onDone={() => {}} />);
  await user.type(screen.getByLabelText(/What happened/), 'Called about the fleet');
  await user.type(screen.getByLabelText(/Follow-up date/), '2026-12-10');
  await user.click(screen.getByRole('button', { name: 'Log activity' }));
  await waitFor(() => expect(calls.some((c) => c.method === 'POST')).toBe(true));
  expect(calls.find((c) => c.method === 'POST')!.body).toMatchObject({
    kind: 'call',
    description: 'Called about the fleet',
    deal_id: 4,
    contact_id: null,
    follow_up_date: '2026-12-10',
    done: false,
  });
});

test('editing an activity with a follow-up can mark it done', async () => {
  const user = userEvent.setup();
  const calls = mockApi({ 'PATCH /activities/9': saved({}) });
  renderWithApp(<ActivityForm record={activity({ follow_up_date: '2026-12-10' })} onDone={() => {}} />);
  expect(screen.getByLabelText(/What happened/)).toHaveValue('Talked through pricing');
  expect(screen.getByLabelText('Contact')).toHaveTextContent('Ada Lovelace');
  await user.click(screen.getByLabelText('Follow-up done'));
  await user.click(screen.getByRole('button', { name: 'Save changes' }));
  await waitFor(() => expect(calls.some((c) => c.method === 'PATCH')).toBe(true));
  expect(calls.find((c) => c.method === 'PATCH')!.body).toMatchObject({ done: true, follow_up_date: '2026-12-10' });
});

test('the record picker works from the keyboard, and a pick can be cleared', async () => {
  const user = userEvent.setup();
  mockApi({
    'GET /organizations': {
      items: [
        { id: 1, name: 'Acme Ltd' },
        { id: 2, name: 'Bolt' },
      ],
      total: 2,
    },
  });
  renderWithApp(<ContactForm onDone={() => {}} />);
  await user.click(screen.getByLabelText('Organization'));
  const search = await screen.findByRole('combobox', { name: 'Search organizations' });
  expect(search).toHaveFocus();
  await screen.findByRole('option', { name: 'Bolt' });
  await user.keyboard('{ArrowDown}{ArrowDown}{ArrowUp}{ArrowDown}{Enter}');
  expect(screen.getByLabelText('Organization')).toHaveTextContent('Bolt');

  await user.click(screen.getByRole('button', { name: 'Clear no organization' }));
  expect(screen.getByLabelText('Organization')).toHaveTextContent('No organization');
});

test('a contact’s organization can be suggested for a deal without replacing one already picked', async () => {
  const user = userEvent.setup();
  mockApi({
    'GET /contacts': {
      items: [{ id: 7, name: 'Ada Lovelace', organization_id: 3, organization_name: 'Analytical Engines' }],
      total: 1,
    },
  });
  renderWithApp(<DealForm defaults={{ organization_id: 1, organization_name: 'Acme Ltd' }} onDone={() => {}} />);
  await user.click(screen.getByRole('button', { name: /Main contact/ }));
  await user.click(await screen.findByRole('option', { name: /Ada Lovelace/ }));
  expect(screen.getByLabelText('Organization')).toHaveTextContent('Acme Ltd');
  await user.click(screen.getByRole('button', { name: 'Use Analytical Engines' }));
  expect(screen.getByLabelText('Organization')).toHaveTextContent('Analytical Engines');
});
