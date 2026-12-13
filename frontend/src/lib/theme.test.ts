import { act, renderHook } from '@testing-library/react';
import indexHtml from '../../index.html?raw';
import { applyTheme, readTheme, saveTheme, THEME_KEY, toggleTheme, useTheme } from './theme';

const html = document.documentElement;

afterEach(() => {
  localStorage.clear();
  html.removeAttribute('data-theme');
  vi.restoreAllMocks();
});

function storageFails() {
  vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
    throw new Error('storage is turned off');
  });
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw new Error('storage is turned off');
  });
}

test('with nothing saved, the mode is light', () => {
  expect(readTheme()).toBe('light');
});

test('a saved mode is read back', () => {
  saveTheme('dark');
  expect(readTheme()).toBe('dark');
  saveTheme('light');
  expect(readTheme()).toBe('light');
});

test('an unknown saved value gives light', () => {
  localStorage.setItem(THEME_KEY, 'purple');
  expect(readTheme()).toBe('light');
});

test('when storage throws, the mode is light and nothing throws', () => {
  storageFails();
  expect(readTheme()).toBe('light');
  expect(() => saveTheme('dark')).not.toThrow();
  expect(() => toggleTheme()).not.toThrow();
  expect(html).toHaveAttribute('data-theme', 'dark');
});

test('applyTheme sets data-theme on <html> for dark and removes it for light', () => {
  applyTheme('dark');
  expect(html).toHaveAttribute('data-theme', 'dark');
  applyTheme('light');
  expect(html).not.toHaveAttribute('data-theme');
});

test('toggleTheme switches the mode and saves it, and useTheme follows', () => {
  const { result } = renderHook(() => useTheme());
  expect(result.current).toBe('light');
  act(() => toggleTheme());
  expect(result.current).toBe('dark');
  expect(readTheme()).toBe('dark');
  act(() => toggleTheme());
  expect(result.current).toBe('light');
  expect(readTheme()).toBe('light');
});

describe('the inline script in index.html', () => {
  const script = /<script>([\s\S]*?)<\/script>/.exec(indexHtml)?.[1] ?? '';
  const run = () => new Function(script)();

  test('uses the same storage key as theme.ts', () => {
    expect(script).toContain(`'${THEME_KEY}'`);
  });

  test('applies a saved dark mode, and nothing else', () => {
    localStorage.setItem(THEME_KEY, 'dark');
    run();
    expect(html).toHaveAttribute('data-theme', 'dark');
    html.removeAttribute('data-theme');
    localStorage.setItem(THEME_KEY, 'light');
    run();
    expect(html).not.toHaveAttribute('data-theme');
  });

  test('leaves light mode on when storage throws', () => {
    storageFails();
    expect(run).not.toThrow();
    expect(html).not.toHaveAttribute('data-theme');
  });
});
