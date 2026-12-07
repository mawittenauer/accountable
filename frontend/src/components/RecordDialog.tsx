import * as Dialog from '@radix-ui/react-dialog';
import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import type { Activity, Contact, Deal, Organization, RecordKind } from '../api/types';
import { ConfirmDelete } from './ConfirmDelete';
import { ActivityForm, type ActivityDefaults } from './forms/ActivityForm';
import { ContactForm, type ContactDefaults } from './forms/ContactForm';
import { DealForm, type DealDefaults } from './forms/DealForm';
import { OrganizationForm } from './forms/OrganizationForm';

type Open =
  | { kind: 'organizations'; record?: Organization | null; onSaved?: (r: Organization) => void }
  | { kind: 'contacts'; record?: Contact | null; defaults?: ContactDefaults; onSaved?: (r: Contact) => void }
  | { kind: 'deals'; record?: Deal | null; defaults?: DealDefaults; onSaved?: (r: Deal) => void }
  | { kind: 'activities'; record?: Activity | null; defaults?: ActivityDefaults; onSaved?: (r: Activity) => void };

type Deleting = { kind: RecordKind; id: number; onDeleted?: () => void };

type Dialogs = {
  open: (what: Open) => void;
  confirmDelete: (what: Deleting) => void;
};

const DialogsContext = createContext<Dialogs | null>(null);

export function useDialogs(): Dialogs {
  const value = useContext(DialogsContext);
  if (!value) throw new Error('useDialogs needs <DialogsProvider>');
  return value;
}

const TITLES = {
  organizations: ['Add organization', 'Edit organization'],
  contacts: ['Add contact', 'Edit contact'],
  deals: ['Add deal', 'Edit deal'],
  activities: ['Log activity', 'Edit activity'],
} as const;

/** One place for every add, edit and delete dialog, so any page or shortcut can open them. */
export function DialogsProvider({ children }: { children: ReactNode }) {
  const [current, setCurrent] = useState<Open | null>(null);
  const [deleting, setDeleting] = useState<Deleting | null>(null);
  const close = useCallback(() => setCurrent(null), []);
  const value = useMemo<Dialogs>(() => ({ open: setCurrent, confirmDelete: setDeleting }), []);

  const done = (saved?: unknown) => {
    const c = current;
    close();
    if (saved && c?.onSaved) (c.onSaved as (r: unknown) => void)(saved);
  };

  return (
    <DialogsContext.Provider value={value}>
      {children}
      <Dialog.Root open={current !== null} onOpenChange={(o) => !o && close()}>
        <Dialog.Portal>
          <Dialog.Overlay className="dialog-overlay" />
          <Dialog.Content className="dialog" aria-describedby={undefined}>
            {current && (
              <>
                <Dialog.Title className="dialog-title">{TITLES[current.kind][current.record ? 1 : 0]}</Dialog.Title>
                {current.kind === 'organizations' && <OrganizationForm record={current.record} onDone={done} />}
                {current.kind === 'contacts' && <ContactForm record={current.record} defaults={current.defaults} onDone={done} />}
                {current.kind === 'deals' && <DealForm record={current.record} defaults={current.defaults} onDone={done} />}
                {current.kind === 'activities' && <ActivityForm record={current.record} defaults={current.defaults} onDone={done} />}
              </>
            )}
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
      <ConfirmDelete
        kind={deleting?.kind ?? 'organizations'}
        id={deleting?.id ?? null}
        onClose={() => setDeleting(null)}
        onDeleted={deleting?.onDeleted}
      />
    </DialogsContext.Provider>
  );
}
