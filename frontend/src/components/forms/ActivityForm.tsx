import { zodResolver } from '@hookform/resolvers/zod';
import { FileText, Mail, Phone } from 'lucide-react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { toast } from 'sonner';
import { z } from 'zod';
import { useSaveRecord } from '../../api/hooks';
import type { Activity } from '../../api/types';
import { parseUtc } from '../../lib/format';
import { ComboBox } from '../ComboBox';
import { errorOf, Field, FormShell, inputProps, link, showServerErrors } from './common';

const KINDS = [
  { value: 'note', label: 'Note', icon: FileText },
  { value: 'call', label: 'Call', icon: Phone },
  { value: 'email', label: 'Email', icon: Mail },
] as const;

const ref = z.object({ id: z.number().nullable(), name: z.string().nullable() });

const schema = z
  .object({
    kind: z.enum(['note', 'call', 'email'], { error: 'Choose a type' }),
    description: z.string().trim().min(1, 'Enter a description'),
    occurred_at: z.string().min(1, 'Enter when it happened'),
    follow_up_date: z.string(),
    done: z.boolean(),
    contact: ref,
    deal: ref,
  })
  .refine((v) => v.contact.id !== null || v.deal.id !== null, {
    message: 'Choose a contact or a deal',
    path: ['contact'],
  });
type Values = z.infer<typeof schema>;

export type ActivityDefaults = { contact_id?: number; contact_name?: string; deal_id?: number; deal_name?: string };

/** A local date-time for <input type="datetime-local">. */
function localInput(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function initialValues(record: Activity | null | undefined, defaults: ActivityDefaults): Values {
  return {
    kind: (record?.kind as Values['kind']) ?? 'call',
    description: record?.description ?? '',
    occurred_at: localInput(record ? parseUtc(record.occurred_at) : new Date()),
    follow_up_date: record?.follow_up_date ?? '',
    done: record?.done ?? false,
    contact: link(record?.contact_id, record?.contact_name, defaults.contact_id, defaults.contact_name),
    deal: link(record?.deal_id, record?.deal_name, defaults.deal_id, defaults.deal_name),
  };
}

export function ActivityForm({
  record,
  defaults,
  onDone,
}: {
  record?: Activity | null;
  defaults?: ActivityDefaults;
  onDone: (saved?: Activity) => void;
}) {
  const form = useForm<Values>({ resolver: zodResolver(schema), defaultValues: initialValues(record, defaults ?? {}) });
  const save = useSaveRecord<Activity>('activities');
  const followUp = useWatch({ control: form.control, name: 'follow_up_date' });
  const submit = form.handleSubmit(async (v) => {
    try {
      const saved = await save.mutateAsync({
        id: record?.id,
        values: {
          kind: v.kind,
          description: v.description,
          occurred_at: new Date(v.occurred_at).toISOString(),
          follow_up_date: v.follow_up_date || null,
          done: v.follow_up_date ? v.done : false,
          contact_id: v.contact.id,
          deal_id: v.deal.id,
        },
      });
      toast.success(record ? 'Activity saved' : 'Activity logged');
      onDone(saved);
    } catch (e) {
      showServerErrors(form, e);
    }
  });
  const kind = useWatch({ control: form.control, name: 'kind' });
  const linkError = errorOf(form, 'contact') ?? errorOf(form, 'contact_id' as never);
  return (
    <FormShell
      onSubmit={submit}
      onCancel={() => onDone()}
      saving={save.isPending}
      saveLabel={record ? 'Save changes' : 'Log activity'}
    >
      <fieldset className="field m-0 border-0 p-0">
        <legend className="mb-1.5 text-[12.5px] font-semibold">
          Type
          <span className="req" aria-hidden>
            *
          </span>
        </legend>
        <div className="flex gap-2" role="radiogroup" aria-label="Type">
          {KINDS.map(({ value, label, icon: Icon }) => (
            <label
              key={value}
              className="chip cursor-pointer"
              aria-pressed={kind === value}
              style={{ boxShadow: 'inset 0 0 0 1px var(--color-outline)' }}
            >
              <input type="radio" value={value} {...form.register('kind')} className="sr-only" />
              <Icon size={14} aria-hidden /> {label}
            </label>
          ))}
        </div>
      </fieldset>
      <Field label="What happened" name="description" required error={errorOf(form, 'description')}>
        <textarea {...inputProps(form, 'description', true)} data-autofocus rows={3} />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="When" name="occurred_at" required error={errorOf(form, 'occurred_at')}>
          <input {...inputProps(form, 'occurred_at', true)} type="datetime-local" />
        </Field>
        <Field label="Follow-up date" name="follow_up_date" error={errorOf(form, 'follow_up_date')}>
          <input {...inputProps(form, 'follow_up_date')} type="date" />
        </Field>
      </div>
      {followUp && (
        <label className="flex items-center gap-2 text-[13px]">
          <input type="checkbox" className="check" {...form.register('done')} /> Follow-up done
        </label>
      )}
      <div className="grid grid-cols-2 gap-3">
        <Field label="Contact" name="contact_id" error={linkError}>
          <Controller
            control={form.control}
            name="contact"
            render={({ field }) => (
              <ComboBox
                id="f-contact_id"
                kind="contacts"
                value={field.value.id}
                label={field.value.name}
                placeholder="No contact"
                invalid={!!linkError}
                onChange={(item) => field.onChange({ id: item?.id ?? null, name: item?.name ?? null })}
              />
            )}
          />
        </Field>
        <Field label="Deal" name="deal_id" error={errorOf(form, 'deal_id' as never)}>
          <Controller
            control={form.control}
            name="deal"
            render={({ field }) => (
              <ComboBox
                id="f-deal_id"
                kind="deals"
                value={field.value.id}
                label={field.value.name}
                placeholder="No deal"
                onChange={(item) => field.onChange({ id: item?.id ?? null, name: item?.name ?? null })}
              />
            )}
          />
        </Field>
      </div>
      <p className="muted -mt-1 text-[12px]">An activity on a deal also shows on its main contact’s timeline.</p>
    </FormShell>
  );
}
