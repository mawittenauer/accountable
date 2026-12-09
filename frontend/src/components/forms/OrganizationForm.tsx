import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { z } from 'zod';
import { useSaveRecord } from '../../api/hooks';
import type { Organization } from '../../api/types';
import { blankToNull, errorOf, Field, FormShell, inputProps, showServerErrors } from './common';

export const WEBSITE_RE = /^(https?:\/\/)?[^\s/.]+(\.[^\s/.]+)+(\/\S*)?$/i;

const schema = z.object({
  name: z.string().trim().min(1, 'Enter a name'),
  website: z
    .string()
    .trim()
    .refine((v) => !v || WEBSITE_RE.test(v), 'Enter a web address like example.com'),
  industry: z.string(),
  notes: z.string(),
});
type Values = z.infer<typeof schema>;

export function OrganizationForm({
  record,
  onDone,
}: {
  record?: Organization | null;
  onDone: (saved?: Organization) => void;
}) {
  const form = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: record?.name ?? '',
      website: record?.website ?? '',
      industry: record?.industry ?? '',
      notes: record?.notes ?? '',
    },
  });
  const save = useSaveRecord<Organization>('organizations');
  const submit = form.handleSubmit(async (v) => {
    try {
      const saved = await save.mutateAsync({
        id: record?.id,
        values: {
          name: v.name,
          website: blankToNull(v.website),
          industry: blankToNull(v.industry),
          notes: blankToNull(v.notes),
        },
      });
      toast.success('Organization saved');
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
      saveLabel={record ? 'Save changes' : 'Add organization'}
    >
      <Field label="Name" name="name" required error={errorOf(form, 'name')}>
        <input {...inputProps(form, 'name', true)} autoComplete="off" />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Website" name="website" error={errorOf(form, 'website')}>
          <input {...inputProps(form, 'website')} placeholder="example.com" autoComplete="off" />
        </Field>
        <Field label="Industry" name="industry" error={errorOf(form, 'industry')}>
          <input {...inputProps(form, 'industry')} list="industries" autoComplete="off" />
          <datalist id="industries">
            {['SaaS', 'Manufacturing', 'Retail', 'Healthcare', 'Logistics', 'Finance', 'Hospitality'].map((i) => (
              <option key={i} value={i} />
            ))}
          </datalist>
        </Field>
      </div>
      <Field label="Notes" name="notes" error={errorOf(form, 'notes')}>
        <textarea {...inputProps(form, 'notes')} rows={3} />
      </Field>
    </FormShell>
  );
}
