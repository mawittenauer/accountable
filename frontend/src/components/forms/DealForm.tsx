import { zodResolver } from '@hookform/resolvers/zod';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { toast } from 'sonner';
import { z } from 'zod';
import { useSaveRecord } from '../../api/hooks';
import type { Deal } from '../../api/types';
import { PROBABILITY, STAGE_LABEL, STAGES, type Stage } from '../../lib/stages';
import { ComboBox } from '../ComboBox';
import { errorOf, Field, FormShell, inputProps, link, showServerErrors } from './common';

const ref = z.object({ id: z.number().nullable(), name: z.string().nullable() });

const schema = z.object({
  name: z.string().trim().min(1, 'Enter a name'),
  stage: z.enum(STAGES, { error: 'Choose a stage' }),
  value: z
    .string()
    .trim()
    .min(1, 'Enter a value')
    .refine((v) => /^\d+(\.\d{1,2})?$/.test(v.replace(/[$,\s]/g, '')), 'Enter a value of 0 or more, like 12500'),
  probability: z
    .string()
    .trim()
    .refine((v) => /^\d{1,3}$/.test(v) && Number(v) <= 100, 'Enter a whole number from 0 to 100'),
  close_date: z.string(),
  organization: ref,
  contact: ref.extend({ organization_id: z.number().nullable(), organization_name: z.string().nullable() }),
});
type Values = z.infer<typeof schema>;

export type DealDefaults = {
  stage?: Stage;
  organization_id?: number;
  organization_name?: string;
  contact_id?: number;
  contact_name?: string;
};

function initialValues(record: Deal | null | undefined, defaults: DealDefaults): Values {
  const stage = record?.stage ?? defaults.stage ?? 'new';
  return {
    name: record?.name ?? '',
    stage,
    value: record ? String(record.value) : '',
    probability: String(record?.probability ?? PROBABILITY[stage]),
    close_date: record?.close_date ?? '',
    organization: link(
      record?.organization_id,
      record?.organization_name,
      defaults.organization_id,
      defaults.organization_name,
    ),
    contact: {
      ...link(record?.contact_id, record?.contact_name, defaults.contact_id, defaults.contact_name),
      organization_id: null,
      organization_name: null,
    },
  };
}

export function DealForm({
  record,
  defaults,
  onDone,
}: {
  record?: Deal | null;
  defaults?: DealDefaults;
  onDone: (saved?: Deal) => void;
}) {
  const form = useForm<Values>({ resolver: zodResolver(schema), defaultValues: initialValues(record, defaults ?? {}) });
  const save = useSaveRecord<Deal>('deals');
  const org = useWatch({ control: form.control, name: 'organization' });
  const contact = useWatch({ control: form.control, name: 'contact' });
  const suggestion =
    contact.organization_id && contact.organization_id !== org.id
      ? { id: contact.organization_id, name: contact.organization_name }
      : null;

  const submit = form.handleSubmit(async (v) => {
    try {
      const saved = await save.mutateAsync({
        id: record?.id,
        values: {
          name: v.name,
          stage: v.stage,
          value: Number(v.value.replace(/[$,\s]/g, '')),
          probability: Number(v.probability),
          close_date: v.close_date || null,
          organization_id: v.organization.id,
          contact_id: v.contact.id,
        },
      });
      toast.success('Deal saved');
      onDone(saved);
    } catch (e) {
      showServerErrors(form, e);
    }
  });

  const stageField = form.register('stage');
  return (
    <FormShell
      onSubmit={submit}
      onCancel={() => onDone()}
      saving={save.isPending}
      saveLabel={record ? 'Save changes' : 'Add deal'}
    >
      <Field label="Name" name="name" required error={errorOf(form, 'name')}>
        <input {...inputProps(form, 'name', true)} autoComplete="off" />
      </Field>
      <div className="grid grid-cols-3 gap-3">
        <Field label="Stage" name="stage" required error={errorOf(form, 'stage')}>
          <select
            {...inputProps(form, 'stage', true)}
            onChange={(e) => {
              stageField.onChange(e);
              // B2: a new stage brings its usual probability.
              form.setValue('probability', String(PROBABILITY[e.target.value as Stage]));
            }}
          >
            {STAGES.map((s) => (
              <option key={s} value={s}>
                {STAGE_LABEL[s]}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Value (USD)" name="value" required error={errorOf(form, 'value')}>
          <input {...inputProps(form, 'value', true)} inputMode="decimal" placeholder="12500" autoComplete="off" />
        </Field>
        <Field label="Probability (%)" name="probability" error={errorOf(form, 'probability')}>
          <input {...inputProps(form, 'probability')} inputMode="numeric" autoComplete="off" />
        </Field>
      </div>
      <Field label="Close date" name="close_date" error={errorOf(form, 'close_date')}>
        <input {...inputProps(form, 'close_date')} type="date" />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Main contact" name="contact_id" error={errorOf(form, 'contact_id' as never)}>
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
                onChange={(item) => {
                  field.onChange({
                    id: item?.id ?? null,
                    name: item?.name ?? null,
                    organization_id: item?.organization_id ?? null,
                    organization_name: item?.organization_name ?? null,
                  });
                  // Picking a contact suggests their organization; fill it in if there's none yet.
                  if (item?.organization_id && !form.getValues('organization').id) {
                    form.setValue('organization', { id: item.organization_id, name: item.organization_name ?? null });
                  }
                }}
              />
            )}
          />
        </Field>
        <Field
          label="Organization"
          name="organization_id"
          error={errorOf(form, 'organization_id' as never)}
          hint={
            suggestion && (
              <button
                type="button"
                className="link self-start border-0 bg-transparent p-0 text-[12px]"
                onClick={() => form.setValue('organization', suggestion)}
              >
                Use {suggestion.name}
              </button>
            )
          }
        >
          <Controller
            control={form.control}
            name="organization"
            render={({ field }) => (
              <ComboBox
                id="f-organization_id"
                kind="organizations"
                value={field.value.id}
                label={field.value.name}
                placeholder="No organization"
                onChange={(item) => field.onChange({ id: item?.id ?? null, name: item?.name ?? null })}
              />
            )}
          />
        </Field>
      </div>
    </FormShell>
  );
}
