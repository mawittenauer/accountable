import * as Dialog from '@radix-ui/react-dialog';
import { toast } from 'sonner';
import { useDeleteImpact, useDeleteRecord } from '../api/hooks';
import type { RecordKind } from '../api/types';

const NOUN: Record<RecordKind, string> = { organizations: 'organization', contacts: 'contact', deals: 'deal' };

/** B13: before any delete, say what will happen, with the real counts from the API. */
export function ConfirmDelete({
  kind,
  id,
  onClose,
  onDeleted,
}: {
  kind: RecordKind;
  id: number | null;
  onClose: () => void;
  onDeleted?: () => void;
}) {
  const impact = useDeleteImpact(kind, id);
  const remove = useDeleteRecord(kind);
  const noun = NOUN[kind];
  const confirm = async () => {
    if (id === null) return;
    try {
      await remove.mutateAsync(id);
      toast.success(`${noun[0].toUpperCase()}${noun.slice(1)} deleted`);
      onClose();
      onDeleted?.();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : `Couldn't delete the ${noun}`);
    }
  };
  return (
    <Dialog.Root open={id !== null} onOpenChange={(open) => !open && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="dialog-overlay" />
        <Dialog.Content className="dialog" style={{ width: 'min(460px, calc(100vw - 32px))' }} role="alertdialog">
          <Dialog.Title className="dialog-title">
            {impact.data ? `Delete ${impact.data.name}?` : `Delete ${noun}?`}
          </Dialog.Title>
          <Dialog.Description className="muted mt-2 text-[14px]" data-testid="delete-summary">
            {impact.isLoading ? 'Checking what is linked to it…' : impact.data?.summary}
          </Dialog.Description>
          <p className="muted mt-2 text-[13px]">This can’t be undone.</p>
          <div className="mt-5 flex justify-end gap-2">
            <Dialog.Close className="btn">Cancel</Dialog.Close>
            <button
              type="button"
              className="btn btn-danger"
              onClick={confirm}
              disabled={!impact.data || remove.isPending}
            >
              {remove.isPending ? 'Deleting…' : `Delete ${noun}`}
            </button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
