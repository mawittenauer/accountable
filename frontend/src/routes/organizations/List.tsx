import { useCallback, useMemo } from 'react';
import { DataTable, type Col } from '../../components/DataTable';
import { TopBar } from '../../components/layout/TopBar';
import { useDialogs } from '../../components/RecordDialog';
import type { Organization } from '../../api/types';
import { shortDate } from '../../lib/format';
import { useToday } from '../../api/hooks';

export function OrganizationList() {
  const dialogs = useDialogs();
  const today = useToday();
  const add = useCallback(() => dialogs.open({ kind: 'organizations' }), [dialogs]);
  const edit = useCallback((record: Organization) => dialogs.open({ kind: 'organizations', record }), [dialogs]);
  const remove = useCallback(
    (r: Organization) => dialogs.confirmDelete({ kind: 'organizations', id: r.id }),
    [dialogs],
  );
  const columns = useMemo<Col<Organization>[]>(
    () => [
      { id: 'name', header: 'Name', sort: 'name', cell: (o) => <span className="font-semibold">{o.name}</span> },
      { id: 'industry', header: 'Industry', sort: 'industry', cell: (o) => o.industry },
      {
        id: 'website',
        header: 'Website',
        sort: 'website',
        cell: (o) =>
          o.website && (
            <a
              className="link font-normal"
              href={o.website.startsWith('http') ? o.website : `https://${o.website}`}
              target="_blank"
              rel="noreferrer"
            >
              {o.website.replace(/^https?:\/\//, '')}
            </a>
          ),
      },
      {
        id: 'contact_count',
        header: 'Contacts',
        sort: 'contact_count',
        align: 'right',
        cell: (o) => <span className="num">{o.contact_count}</span>,
      },
      {
        id: 'deal_count',
        header: 'Deals',
        sort: 'deal_count',
        align: 'right',
        cell: (o) => <span className="num">{o.deal_count}</span>,
      },
      {
        id: 'created_at',
        header: 'Added',
        sort: 'created_at',
        align: 'right',
        cell: (o) => <span className="num muted">{shortDate(o.created_at.slice(0, 10), today)}</span>,
      },
    ],
    [today],
  );
  return (
    <>
      <TopBar
        title="Organizations"
        search={{ table: 'organizations' }}
        add={{ label: 'Add organization', onClick: add }}
      />
      <DataTable
        kind="organizations"
        columns={columns}
        noun={{ one: 'organization', many: 'organizations' }}
        defaultSort="name"
        onAdd={add}
        onEdit={edit}
        onDelete={remove}
      />
    </>
  );
}
