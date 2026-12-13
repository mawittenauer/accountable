import * as Dialog from '@radix-ui/react-dialog';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createShortcutHandler, isSaveCombo, SHORTCUT_LIST, type ShortcutActions } from './shortcuts';

function setup(overrides: Partial<ShortcutActions> = {}) {
  const actions = {
    focusSearch: vi.fn(),
    add: vi.fn(),
    go: vi.fn(),
    help: vi.fn(),
    toggleTheme: vi.fn(),
    dialogOpen: () => false,
    ...overrides,
  };
  let clock = 0;
  const handler = createShortcutHandler(
    () => actions,
    () => clock,
  );
  const press = (key: string, target: EventTarget = document.body, extra: KeyboardEventInit = {}) => {
    const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...extra });
    Object.defineProperty(event, 'target', { value: target });
    handler(event);
    return event;
  };
  return { actions, press, tick: (ms: number) => (clock += ms) };
}

test('each shortcut fires the right action', () => {
  const { actions, press } = setup();
  press('/');
  expect(actions.focusSearch).toHaveBeenCalledOnce();
  press('n');
  press('N');
  expect(actions.add).toHaveBeenCalledTimes(2);
  press('?', document.body, { shiftKey: true });
  expect(actions.help).toHaveBeenCalledOnce();
  for (const [letter, path] of [
    ['d', '/'],
    ['p', '/pipeline'],
    ['l', '/deals'],
    ['o', '/organizations'],
    ['c', '/contacts'],
  ]) {
    press('g');
    press(letter);
    expect(actions.go).toHaveBeenLastCalledWith(path);
  }
});

test('G then a letter must come close together', () => {
  const { actions, press, tick } = setup();
  press('g');
  tick(3000);
  press('p');
  expect(actions.go).not.toHaveBeenCalled();
});

test('a letter alone does not navigate', () => {
  const { actions, press } = setup();
  press('p');
  expect(actions.go).not.toHaveBeenCalled();
});

test('single-key shortcuts are ignored while typing', () => {
  const { actions, press } = setup();
  const input = document.createElement('input');
  const textarea = document.createElement('textarea');
  press('/', input);
  press('n', textarea);
  press('g', input);
  press('d', input);
  expect(actions.focusSearch).not.toHaveBeenCalled();
  expect(actions.add).not.toHaveBeenCalled();
  expect(actions.go).not.toHaveBeenCalled();
  const checkbox = Object.assign(document.createElement('input'), { type: 'checkbox' });
  press('n', checkbox);
  expect(actions.add).toHaveBeenCalledOnce();
});

test('nothing fires while a dialog is open, or with Ctrl', () => {
  const { actions, press } = setup({ dialogOpen: () => true });
  press('n');
  expect(actions.add).not.toHaveBeenCalled();
  const other = setup();
  other.press('n', document.body, { ctrlKey: true });
  expect(other.actions.add).not.toHaveBeenCalled();
});

test('Shift+D switches the mode; plain D does not', () => {
  const { actions, press } = setup();
  const event = press('D', document.body, { shiftKey: true });
  expect(actions.toggleTheme).toHaveBeenCalledOnce();
  expect(event.defaultPrevented).toBe(true);
  press('d');
  expect(actions.toggleTheme).toHaveBeenCalledOnce();
});

test('G then Shift+D switches the mode and stays put; G then D still goes to the dashboard', () => {
  const { actions, press } = setup();
  press('g');
  press('D', document.body, { shiftKey: true });
  expect(actions.toggleTheme).toHaveBeenCalledOnce();
  expect(actions.go).not.toHaveBeenCalled();
  press('d'); // the G wait was reset, so this is a plain D
  expect(actions.go).not.toHaveBeenCalled();
  press('g');
  press('d');
  expect(actions.go).toHaveBeenCalledWith('/');
});

test('Shift+D is ignored while typing or while a dialog is open', () => {
  const { actions, press } = setup();
  press('D', document.createElement('input'), { shiftKey: true });
  expect(actions.toggleTheme).not.toHaveBeenCalled();
  const inDialog = setup({ dialogOpen: () => true });
  inDialog.press('D', document.body, { shiftKey: true });
  expect(inDialog.actions.toggleTheme).not.toHaveBeenCalled();
});

test('the shortcuts list includes Shift+D', () => {
  expect(SHORTCUT_LIST).toContainEqual({ keys: ['Shift', 'D'], label: 'Switch between light and dark mode' });
});

test('Ctrl or ⌘ with Enter saves', () => {
  expect(isSaveCombo({ key: 'Enter', ctrlKey: true, metaKey: false })).toBe(true);
  expect(isSaveCombo({ key: 'Enter', ctrlKey: false, metaKey: true })).toBe(true);
  expect(isSaveCombo({ key: 'Enter', ctrlKey: false, metaKey: false })).toBe(false);
});

test('Esc closes the top dialog only', async () => {
  const user = userEvent.setup();
  render(
    <Dialog.Root defaultOpen>
      <Dialog.Portal>
        <Dialog.Content aria-describedby={undefined}>
          <Dialog.Title>Edit deal</Dialog.Title>
          <Dialog.Root defaultOpen>
            <Dialog.Portal>
              <Dialog.Content aria-describedby={undefined}>
                <Dialog.Title>Delete deal?</Dialog.Title>
              </Dialog.Content>
            </Dialog.Portal>
          </Dialog.Root>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>,
  );
  expect(screen.getByText('Delete deal?')).toBeInTheDocument();
  await user.keyboard('{Escape}');
  expect(screen.queryByText('Delete deal?')).not.toBeInTheDocument();
  expect(screen.getByText('Edit deal')).toBeInTheDocument();
});
