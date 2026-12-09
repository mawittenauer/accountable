import { zodResolver } from '@hookform/resolvers/zod';
import { Controller, useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { z } from 'zod';
import { useSaveRecord } from '../../api/hooks';
import type { Contact } from '../../api/types';
import { STATUS_LABEL, STATUSES, type Status } from '../../lib/stages';
import { ComboBox } from '../ComboBox';
import { blankToNull, errorOf, Field, FormShell, inputProps, link, showServerErrors } from './common';

const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

const schema = z.object({
  name: z.string().trim().min(1, 'Enter a name'),
  email: z
    .string()
    .trim()
    .refine((v) => !v || EMAIL_RE.test(v), 'Enter an email address like name@example.com'),
  phone: z.string(),
  job_title: z.string(),
  status: z.enum(STATUSES),
  organization: z.object({ id: z.number().nullable(), name: z.string().nullable() }),
});
type Values = z.infer<typeof schema>;

export type ContactDefaults = { organization_id?: number; organization_name?: string; status?: Status };

function initialValues(record: Contact | null | undefined, defaults: ContactDefaults): Values {
  return {
    name: record?.name ?? '',
    email: record?.email ?? '',
    phone: record?.phone ?? '',
    job_title: record?.job_title ?? '',
    status: record?.status ?? defaults.status ?? 'lead',
    organization: link(
      record?.organization_id,
      record?.organization_name,
      defaults.organization_id,
      defaults.organization_name,
    ),
  };
}

export function ContactForm({
  record,
  defaults,
  onDone,
}: {
  record?: Contact | null;
  defaults?: ContactDefaults;
  onDone: (saved?: Contact) => void;
}) {
  const form = useForm<Values>({ resolver: zodResolver(schema), defaultValues: initialValues(record, defaults ?? {}) });
  const save = useSaveRecord<Contact>('contacts');
  const submit = form.handleSubmit(async (v) => {
    try {
      const saved = await save.mutateAsync({
        id: record?.id,
        values: {
          name: v.name,
          email: blankToNull(v.email),
          phone: blankToNull(v.phone),
          job_title: blankToNull(v.job_title),
          status: v.status,
          organization_id: v.organization.id,
        },
      });
      toast.success('Contact saved');
      onDone(saved);
    } catch (e) {
      showServerErrors(form, e);
    }
  });
  return (
    <FormShell
      onSubmit={submit}
      onCancel={() => onDone()}
      saving={save.isPending}
      saveLabel={record ? 'Save changes' : 'Add contact'}
    >
      <Field label="Name" name="name" required error={errorOf(form, 'name')}>
        <input {...inputProps(form, 'name', true)} autoComplete="off" />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Email" name="email" error={errorOf(form, 'email')}>
          <input {...inputProps(form, 'email')} type="email" autoComplete="off" />
        </Field>
        <Field label="Phone" name="phone" error={errorOf(form, 'phone')}>
          <input {...inputProps(form, 'phone')} type="tel" autoComplete="off" />
        </Field>
        <Field label="Job title" name="job_title" error={errorOf(form, 'job_title')}>
          <input {...inputProps(form, 'job_title')} autoComplete="off" />
        </Field>
        <Field label="Status" name="status" error={errorOf(form, 'status')}>
          <select {...inputProps(form, 'status')}>
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {STATUS_LABEL[s]}
              </option>
            ))}
          </select>
        </Field>
      </div>
      <Field label="Organization" name="organization_id" error={errorOf(form, 'organization_id' as never)}>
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
    </FormShell>
  );
}
