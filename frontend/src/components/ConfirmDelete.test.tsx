import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { RecordKind } from '../api/types';
import { mockApi, renderWithApp } from '../test/render';
import { ConfirmDelete } from './ConfirmDelete';

const cases: [RecordKind, string, string][] = [
  ['organizations', 'Acme Ltd', 'Its 4 contacts and 2 deals will be kept without an organization.'],
  [
    'contacts',
    'Ada Lovelace',
    'Their 2 deals will be kept with no main contact. 3 activities linked only to them will be deleted.',
  ],
  ['deals', 'Fleet renewal', '5 activities will be deleted with it. Its 2 stage changes will go too.'],
];

test.each(cases)('shows the counts from the API for %s', async (kind, name, summary) => {
  mockApi({ [`GET /${kind}/9/delete-impact`]: { name, counts: {}, summary } });
  renderWithApp(<ConfirmDelete kind={kind} id={9} onClose={() => {}} />);
  expect(await screen.findByRole('heading', { name: `Delete ${name}?` })).toBeInTheDocument();
  expect(screen.getByTestId('delete-summary')).toHaveTextContent(summary);
  expect(
    screen.getByRole('button', { name: `Delete ${kind === 'organizations' ? 'organization' : kind.slice(0, -1)}` }),
  ).toBeEnabled();
});

test('deleting calls the API, then closes', async () => {
  const user = userEvent.setup();
  const calls = mockApi({
    'GET /deals/9/delete-impact': { name: 'Fleet', counts: {}, summary: 'It has no activities.' },
    'DELETE /deals/9': { ok: true },
  });
  const onClose = vi.fn();
  const onDeleted = vi.fn();
  renderWithApp(<ConfirmDelete kind="deals" id={9} onClose={onClose} onDeleted={onDeleted} />);
  await user.click(await screen.findByRole('button', { name: 'Delete deal' }));
  await waitFor(() => expect(onDeleted).toHaveBeenCalled());
  expect(onClose).toHaveBeenCalled();
  expect(calls.some((c) => c.method === 'DELETE' && c.url.pathname === '/api/deals/9')).toBe(true);
});
