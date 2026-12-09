import { useCallback, useMemo } from 'react';
import { Link } from 'react-router';
import { LateBadge, StageLabel } from '../../components/Badge';
import { DataTable, useTableParams, type Col } from '../../components/DataTable';
import { TopBar } from '../../components/layout/TopBar';
import { Money } from '../../components/Money';
import { useDialogs } from '../../components/RecordDialog';
import { useToday } from '../../api/hooks';
import type { Deal } from '../../api/types';
import { shortDate } from '../../lib/format';
import { STAGE_LABEL, STAGES, type Stage } from '../../lib/stages';

export function DealList() {
  const dialogs = useDialogs();
  const today = useToday();
  const p = useTableParams('created_at', 'desc');
  const stage = (STAGES as readonly string[]).includes(p.get('stage') ?? '') ? (p.get('stage') as Stage) : null;
  const late = p.get('late') === 'true';
  const add = useCallback(
    () => dialogs.open({ kind: 'deals', defaults: stage ? { stage } : undefined }),
    [dialogs, stage],
  );
  const edit = useCallback((record: Deal) => dialogs.open({ kind: 'deals', record }), [dialogs]);
  const remove = useCallback((r: Deal) => dialogs.confirmDelete({ kind: 'deals', id: r.id }), [dialogs]);
  const columns = useMemo<Col<Deal>[]>(
    () => [
      {
        id: 'name',
        header: 'Name',
        sort: 'name',
        cell: (d) => (
          <span className="flex items-center gap-2">
            <span className="font-semibold">{d.name}</span>
            {d.is_late && <LateBadge />}
          </span>
        ),
      },
      {
        id: 'organization',
        header: 'Organization',
        sort: 'organization',
        cell: (d) =>
          d.organization_id && (
            <Link to={`/organizations/${d.organization_id}`} className="hover:underline">
              {d.organization_name}
            </Link>
          ),
      },
      {
        id: 'contact',
        header: 'Main contact',
        sort: 'contact',
        cell: (d) =>
          d.contact_id && (
            <Link to={`/contacts/${d.contact_id}`} className="hover:underline">
              {d.contact_name}
            </Link>
          ),
      },
      { id: 'stage', header: 'Stage', sort: 'stage', cell: (d) => <StageLabel stage={d.stage} /> },
      {
        id: 'value',
        header: 'Value (USD)',
        sort: 'value',
        align: 'right',
        cell: (d) => <Money value={d.value} className="font-semibold" />,
      },
      {
        id: 'probability',
        header: 'Prob.',
        sort: 'probability',
        align: 'right',
        cell: (d) => <span className="num">{d.probability}%</span>,
      },
      {
        id: 'close_date',
        header: 'Close date',
        sort: 'close_date',
        align: 'right',
        cell: (d) => (
          <span className={`num ${d.is_late ? 'font-semibold text-raspberry-deep' : ''}`}>
            {shortDate(d.close_date, today)}
          </span>
        ),
      },
    ],
    [today],
  );
  const toolbar = (
    <>
      <div role="group" aria-label="Filter deals" className="flex gap-2">
        <button
          type="button"
          className="chip"
          aria-pressed={!late && !stage}
          onClick={() => p.set({ late: null, stage: null })}
        >
          All deals
        </button>
        <button
          type="button"
          className="chip"
          aria-pressed={late}
          onClick={() => p.set({ late: late ? null : 'true', stage: null })}
        >
          <span className="dot bg-raspberry" aria-hidden /> Late only
        </button>
      </div>
      <label className="ml-auto flex items-center gap-2 text-[12.5px]">
        <span className="muted">Stage</span>
        <select
          className="input w-auto py-1.5"
          value={stage ?? ''}
          onChange={(e) => p.set({ stage: e.target.value || null, late: null })}
        >
          <option value="">Any stage</option>
          {STAGES.map((s) => (
            <option key={s} value={s}>
              {STAGE_LABEL[s]}
            </option>
          ))}
        </select>
      </label>
    </>
  );
  const filterLabel = late ? 'late deals' : stage ? STAGE_LABEL[stage] : undefined;
  return (
    <>
      <TopBar title="Deals" search={{ table: 'deals' }} add={{ label: 'Add deal', onClick: add }} />
      <DataTable
        kind="deals"
        columns={columns}
        noun={{ one: 'deal', many: 'deals' }}
        defaultSort="created_at"
        defaultDir="desc"
        extraParams={{ stage: stage ?? undefined, late: late || undefined }}
        filterLabel={filterLabel}
        onAdd={add}
        onEdit={edit}
        onDelete={remove}
        toolbar={toolbar}
      />
    </>
  );
}
