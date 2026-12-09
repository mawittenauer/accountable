import type { ReactNode } from 'react';
import type { FieldValues, Path, UseFormReturn } from 'react-hook-form';
import { toast } from 'sonner';
import { ApiError } from '../../api/client';

export function Field({
  label,
  name,
  required,
  error,
  children,
  hint,
}: {
  label: string;
  name: string;
  required?: boolean;
  error?: string;
  children: ReactNode;
  hint?: ReactNode;
}) {
  return (
    <div className="field">
      <label htmlFor={`f-${name}`} className="text-[12.5px] font-semibold">
        {label}
        {required && (
          <span className="req" aria-hidden>
            *
          </span>
        )}
        {required && <span className="sr-only"> (required)</span>}
      </label>
      {children}
      {hint}
      {error && (
        <span className="field-error" id={`f-${name}-error`} role="alert">
          {error}
        </span>
      )}
    </div>
  );
}

/** Props for an input: its id, its error link, and the register call. */
export function inputProps<T extends FieldValues>(form: UseFormReturn<T>, name: Path<T>, required = false) {
  const error = form.formState.errors[name]?.message as string | undefined;
  return {
    id: `f-${name}`,
    className: 'input',
    'aria-invalid': error ? true : undefined,
    'aria-describedby': error ? `f-${name}-error` : undefined,
    'aria-required': required || undefined,
    ...form.register(name),
  };
}

export function errorOf<T extends FieldValues>(form: UseFormReturn<T>, name: Path<T>): string | undefined {
  return form.formState.errors[name]?.message as string | undefined;
}

/** Put the API's field errors next to their fields; anything else becomes a toast. */
export function showServerErrors<T extends FieldValues>(form: UseFormReturn<T>, error: unknown) {
  if (error instanceof ApiError && Object.keys(error.fields).length) {
    for (const [field, message] of Object.entries(error.fields)) {
      form.setError(field as Path<T>, { type: 'server', message });
    }
    return;
  }
  toast.error(error instanceof Error ? error.message : 'Something went wrong. Try again.');
}

export function FormShell({
  onSubmit,
  onCancel,
  saving,
  saveLabel,
  children,
}: {
  onSubmit: () => void;
  onCancel: () => void;
  saving: boolean;
  saveLabel: string;
  children: ReactNode;
}) {
  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit();
      }}
      className="mt-4 flex flex-col gap-3.5"
    >
      {children}
      <div className="mt-2 flex items-center justify-end gap-2">
        <span className="muted mr-auto text-[12px]">
          <kbd>Ctrl/⌘</kbd> + <kbd>Enter</kbd> to save
        </span>
        <button type="button" className="btn" onClick={onCancel}>
          Cancel
        </button>
        <button type="submit" className="btn btn-primary" disabled={saving}>
          {saving ? 'Saving…' : saveLabel}
        </button>
      </div>
    </form>
  );
}

/** A linked record for a combo box: the record's own link, else the default one, else none. */
export function link(id?: number | null, name?: string | null, defaultId?: number, defaultName?: string) {
  return { id: id ?? defaultId ?? null, name: name ?? defaultName ?? null };
}

export const blankToNull = (v: string | undefined | null) => (v && v.trim() ? v.trim() : null);
