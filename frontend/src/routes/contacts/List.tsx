import { useCallback, useMemo } from 'react';
import { Link } from 'react-router';
import { StatusBadge } from '../../components/Badge';
import { DataTable, useTableParams, type Col } from '../../components/DataTable';
import { TopBar } from '../../components/layout/TopBar';
import { useDialogs } from '../../components/RecordDialog';
import type { Contact } from '../../api/types';
import { STATUS_LABEL, STATUSES, type Status } from '../../lib/stages';

export function ContactList() {
  const dialogs = useDialogs();
  const p = useTableParams('name');
  const status = (STATUSES as readonly string[]).includes(p.get('status') ?? '') ? (p.get('status') as Status) : null;
  const add = useCallback(
    () => dialogs.open({ kind: 'contacts', defaults: status ? { status } : undefined }),
    [dialogs, status],
  );
  const edit = useCallback((record: Contact) => dialogs.open({ kind: 'contacts', record }), [dialogs]);
  const remove = useCallback((r: Contact) => dialogs.confirmDelete({ kind: 'contacts', id: r.id }), [dialogs]);
  const columns = useMemo<Col<Contact>[]>(
    () => [
      { id: 'name', header: 'Name', sort: 'name', cell: (c) => <span className="font-semibold">{c.name}</span> },
      {
        id: 'organization',
        header: 'Organization',
        sort: 'organization',
        cell: (c) =>
          c.organization_id && (
            <Link to={`/organizations/${c.organization_id}`} className="hover:underline">
              {c.organization_name}
            </Link>
          ),
      },
      { id: 'job_title', header: 'Job title', sort: 'job_title', cell: (c) => c.job_title },
      { id: 'email', header: 'Email', sort: 'email', cell: (c) => c.email },
      { id: 'phone', header: 'Phone', sort: 'phone', cell: (c) => c.phone && <span className="num">{c.phone}</span> },
      { id: 'status', header: 'Status', sort: 'status', cell: (c) => <StatusBadge status={c.status} /> },
    ],
    [],
  );
  const filters = (
    <div role="group" aria-label="Filter by status" className="flex gap-2">
      {[null, ...STATUSES].map((s) => (
        <button
          key={s ?? 'all'}
          type="button"
          className="chip"
          aria-pressed={status === s}
          onClick={() => p.set({ status: s })}
        >
          {s ? STATUS_LABEL[s] : 'All'}
        </button>
      ))}
    </div>
  );
  return (
    <>
      <TopBar title="Contacts" search={{ table: 'contacts' }} add={{ label: 'Add contact', onClick: add }} />
      <DataTable
        kind="contacts"
        columns={columns}
        noun={{ one: 'contact', many: 'contacts' }}
        defaultSort="name"
        extraParams={{ status: status ?? undefined }}
        filterLabel={status ? `${STATUS_LABEL[status].toLowerCase()}s` : undefined}
        onAdd={add}
        onEdit={edit}
        onDelete={remove}
        toolbar={filters}
      />
    </>
  );
}
