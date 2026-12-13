import * as Dialog from '@radix-ui/react-dialog';
import { SHORTCUT_LIST } from '../lib/shortcuts';

export function ShortcutsDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="dialog-overlay" />
        <Dialog.Content
          className="dialog"
          style={{ width: 'min(440px, calc(100vw - 32px))' }}
          aria-describedby={undefined}
        >
          <Dialog.Title className="dialog-title">Keyboard shortcuts</Dialog.Title>
          <ul className="mt-3 flex flex-col">
            {SHORTCUT_LIST.map((s) => (
              <li
                key={s.label}
                className="flex items-center justify-between py-2 text-[13.5px]"
                style={{ boxShadow: '0 -1px 0 var(--color-line)' }}
              >
                <span>{s.label}</span>
                <span className="flex gap-1">
                  {s.keys.map((k, i) => (
                    <span key={k} className="flex items-center gap-1">
                      {i > 0 && <span className="muted text-[11px]">{s.keys[0] === 'G' ? 'then' : '+'}</span>}
                      <kbd>{k}</kbd>
                    </span>
                  ))}
                </span>
              </li>
            ))}
          </ul>
          <div className="mt-4 flex justify-end">
            <Dialog.Close className="btn">Close</Dialog.Close>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
