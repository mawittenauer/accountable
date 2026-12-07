import { screen } from '@testing-library/react';
import { renderWithApp } from '../../test/render';
import { Rail } from './Rail';

test('rail links get real classes and mark the current section', () => {
  renderWithApp(<Rail onHelp={() => {}} />, { path: '/pipeline', route: '/pipeline' });
  for (const name of ['Dashboard', 'Pipeline', 'Deals', 'Organizations', 'Contacts']) {
    const link = screen.getByRole('link', { name });
    expect(link).toHaveClass('text-sea-mist');
    expect(link.className).not.toContain('=>');
    expect(link.querySelector('svg')).not.toBeNull();
  }
  expect(screen.getByRole('link', { name: 'Pipeline' })).toHaveAttribute('aria-current', 'page');
  expect(screen.getByRole('link', { name: 'Dashboard' })).not.toHaveAttribute('aria-current');
});
