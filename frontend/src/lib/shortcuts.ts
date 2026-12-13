/**
 * Keyboard shortcuts (S7): `/` search, `N` add, `G` then a letter to go somewhere,
 * `Shift+D` light or dark mode, `?` help.
 * `Ctrl/⌘+Enter` saves the open form (see isSaveCombo); `Esc` is left to the dialogs, so
 * only the top one closes.
 */

export const SECTIONS = {
  d: { path: '/', label: 'Dashboard' },
  p: { path: '/pipeline', label: 'Pipeline' },
  l: { path: '/deals', label: 'Deals' },
  o: { path: '/organizations', label: 'Organizations' },
  c: { path: '/contacts', label: 'Contacts' },
} as const;
export type SectionKey = keyof typeof SECTIONS;

export const SHORTCUT_LIST: { keys: string[]; label: string }[] = [
  { keys: ['/'], label: 'Search' },
  { keys: ['N'], label: 'Add a record on this page' },
  { keys: ['Ctrl/⌘', 'Enter'], label: 'Save the open form' },
  { keys: ['Esc'], label: 'Close the dialog' },
  ...Object.entries(SECTIONS).map(([key, s]) => ({ keys: ['G', key.toUpperCase()], label: `Go to ${s.label}` })),
  { keys: ['Shift', 'D'], label: 'Switch between light and dark mode' },
  { keys: ['?'], label: 'Show these shortcuts' },
];

export type ShortcutActions = {
  focusSearch: () => void;
  add?: () => void;
  go: (path: string) => void;
  help: () => void;
  toggleTheme: () => void;
  /** True while a dialog is open: single-key shortcuts then do nothing. */
  dialogOpen: () => boolean;
};

/** Typing in a field, a select or anything editable. */
export function isTyping(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target.isContentEditable) return true;
  const tag = target.tagName;
  if (tag === 'TEXTAREA' || tag === 'SELECT') return true;
  if (tag === 'INPUT') {
    const type = (target as HTMLInputElement).type;
    return !['checkbox', 'radio', 'button', 'submit', 'reset'].includes(type);
  }
  return target.getAttribute('role') === 'combobox';
}

export function isSaveCombo(e: Pick<KeyboardEvent, 'key' | 'ctrlKey' | 'metaKey'>): boolean {
  return e.key === 'Enter' && (e.ctrlKey || e.metaKey);
}

const G_WINDOW_MS = 1500;

/** The action for a single key, if it has one: `/`, `N` or `?`. */
function singleKeyAction(key: string, actions: ShortcutActions): (() => void) | undefined {
  if (key === '/') return actions.focusSearch;
  if (key === 'n') return actions.add;
  if (key === '?') return actions.help;
  return undefined;
}

export function createShortcutHandler(getActions: () => ShortcutActions, now: () => number = Date.now) {
  let gPressedAt: number | null = null;
  return (e: KeyboardEvent) => {
    if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || isTyping(e.target)) return;
    const actions = getActions();
    if (actions.dialogOpen()) return;
    // Before the G sequence, which lowercases keys: G then Shift+D switches the mode, not to the dashboard.
    if (e.shiftKey && e.key === 'D') {
      gPressedAt = null;
      e.preventDefault();
      actions.toggleTheme();
      return;
    }
    const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;

    const afterG = gPressedAt !== null && now() - gPressedAt <= G_WINDOW_MS;
    gPressedAt = null;
    if (afterG && key in SECTIONS) {
      e.preventDefault();
      actions.go(SECTIONS[key as SectionKey].path);
      return;
    }
    if (key === 'g') {
      gPressedAt = now();
      return;
    }
    const action = singleKeyAction(key, actions);
    if (action) {
      e.preventDefault();
      action();
    }
  };
}
