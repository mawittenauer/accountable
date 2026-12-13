import { useSyncExternalStore } from 'react';

/**
 * Light or dark mode (S11, decision 13). The mode is the `data-theme` attribute on `<html>`,
 * which every colour token follows, and it is kept in localStorage. The inline script in
 * index.html applies it before the app loads, so a dark page never flashes light.
 */
export type Theme = 'light' | 'dark';

/** index.html's inline script uses the same key; a unit test keeps them in step. */
export const THEME_KEY = 'accountable-theme';

const listeners = new Set<() => void>();

/** The saved mode. Light when nothing is saved, the value is unknown, or storage can't be read. */
export function readTheme(): Theme {
  try {
    return localStorage.getItem(THEME_KEY) === 'dark' ? 'dark' : 'light';
  } catch {
    return 'light';
  }
}

export function saveTheme(theme: Theme): void {
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch {
    // Storage is turned off: the mode still switches, but only until the page reloads.
  }
}

export function applyTheme(theme: Theme): void {
  if (theme === 'dark') document.documentElement.setAttribute('data-theme', 'dark');
  else document.documentElement.removeAttribute('data-theme');
  listeners.forEach((notify) => notify());
}

function currentTheme(): Theme {
  return document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
}

/** Switch to the other mode and remember it: the rail's button and `Shift+D`. */
export function toggleTheme(): void {
  const next = currentTheme() === 'dark' ? 'light' : 'dark';
  applyTheme(next);
  saveTheme(next);
}

function subscribe(notify: () => void) {
  listeners.add(notify);
  return () => {
    listeners.delete(notify);
  };
}

/** The current mode, re-rendering when it changes. */
export function useTheme(): Theme {
  return useSyncExternalStore(subscribe, currentTheme);
}
