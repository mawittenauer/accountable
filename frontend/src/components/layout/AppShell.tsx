import * as Tooltip from '@radix-ui/react-tooltip';
import { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Outlet, useNavigate } from 'react-router';
import { createShortcutHandler } from '../../lib/shortcuts';
import { toggleTheme } from '../../lib/theme';
import { DialogsProvider } from '../RecordDialog';
import { ShortcutsDialog } from '../ShortcutsDialog';
import { Rail } from './Rail';

type Shell = { setAdd: (add: (() => void) | undefined) => void };
const ShellContext = createContext<Shell>({ setAdd: () => {} });

/** The page's main Add action, for the `N` shortcut. */
export function useRegisterAdd(add: (() => void) | undefined) {
  const { setAdd } = useContext(ShellContext);
  const ref = useRef(add);
  const hasAdd = add !== undefined;
  useEffect(() => {
    ref.current = add;
  });
  // Re-register only when the page gains or loses an Add action, not on every render.
  useEffect(() => {
    setAdd(hasAdd ? () => ref.current?.() : undefined);
    return () => setAdd(undefined);
  }, [setAdd, hasAdd]);
}

export function AppShell() {
  const navigate = useNavigate();
  const [help, setHelp] = useState(false);
  const add = useRef<(() => void) | undefined>(undefined);
  const shell = useMemo<Shell>(() => ({ setAdd: (fn) => (add.current = fn) }), []);

  useEffect(() => {
    const handler = createShortcutHandler(() => ({
      focusSearch: () => document.getElementById('search')?.focus(),
      add: add.current,
      go: (path) => navigate(path),
      help: () => setHelp(true),
      toggleTheme,
      dialogOpen: () => document.querySelector('[role="dialog"], [role="alertdialog"]') !== null,
    }));
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [navigate]);

  return (
    <ShellContext.Provider value={shell}>
      <Tooltip.Provider delayDuration={200}>
        <DialogsProvider>
          <div
            className="flex min-h-screen"
            style={{ background: 'linear-gradient(to right, var(--color-band) 72px, var(--color-bg) 72px)' }}
          >
            <Rail onHelp={() => setHelp(true)} />
            <main className="min-w-0 flex-1 px-6 pt-5 pb-8">
              <Outlet />
            </main>
          </div>
          <ShortcutsDialog open={help} onOpenChange={setHelp} />
        </DialogsProvider>
      </Tooltip.Provider>
    </ShellContext.Provider>
  );
}
