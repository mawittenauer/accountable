import * as Tooltip from '@radix-ui/react-tooltip';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { readTheme } from '../lib/theme';
import { ThemeToggle } from './ThemeToggle';

afterEach(() => {
  localStorage.clear();
  document.documentElement.removeAttribute('data-theme');
});

function renderToggle() {
  render(
    <Tooltip.Provider>
      <ThemeToggle />
    </Tooltip.Provider>,
  );
}

test('switches to dark mode and back, saving each choice', async () => {
  const user = userEvent.setup();
  renderToggle();
  await user.click(screen.getByRole('button', { name: 'Switch to dark mode' }));
  expect(document.documentElement).toHaveAttribute('data-theme', 'dark');
  expect(readTheme()).toBe('dark');

  await user.click(screen.getByRole('button', { name: 'Switch to light mode' }));
  expect(document.documentElement).not.toHaveAttribute('data-theme');
  expect(readTheme()).toBe('light');
  expect(screen.getByRole('button', { name: 'Switch to dark mode' })).toBeInTheDocument();
});

test('is a real button that works from the keyboard', async () => {
  const user = userEvent.setup();
  renderToggle();
  await user.tab();
  expect(screen.getByRole('button', { name: 'Switch to dark mode' })).toHaveFocus();
  await user.keyboard('{Enter}');
  expect(document.documentElement).toHaveAttribute('data-theme', 'dark');
  await user.keyboard(' ');
  expect(document.documentElement).not.toHaveAttribute('data-theme');
});
