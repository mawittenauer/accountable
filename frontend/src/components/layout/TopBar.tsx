import { FileText, Plus } from 'lucide-react';
import type { ReactNode } from 'react';
import { TableSearch } from '../DataTable';
import { GlobalSearch } from '../GlobalSearch';
import { useDialogs } from '../RecordDialog';
import { useRegisterAdd } from './AppShell';
import type { ActivityDefaults } from '../forms/ActivityForm';

type Props = {
  title: ReactNode;
  crumb?: ReactNode;
  /** On table pages the search box filters the table; elsewhere it finds any record. */
  search?: { table: string } | 'global';
  add?: { label: string; onClick: () => void };
  activityDefaults?: ActivityDefaults;
  actions?: ReactNode;
};

export function TopBar({ title, crumb, search = 'global', add, activityDefaults, actions }: Props) {
  const dialogs = useDialogs();
  useRegisterAdd(add?.onClick);
  return (
    <header className="mb-4 flex items-center gap-3">
      <div className="min-w-0">
        {crumb && <div className="muted text-[13px]">{crumb}</div>}
        <h1 className="truncate text-[22px] font-semibold tracking-[-0.01em]">{title}</h1>
      </div>
      <div className="ml-auto flex items-center gap-2">
        {search === 'global' ? <GlobalSearch /> : <TableSearch noun={search.table} />}
        {actions}
        <button
          type="button"
          className="btn"
          onClick={() => dialogs.open({ kind: 'activities', defaults: activityDefaults })}
        >
          <FileText aria-hidden /> Log activity
        </button>
        {add && (
          <button type="button" className="btn btn-primary" onClick={add.onClick}>
            <Plus aria-hidden /> {add.label}
          </button>
        )}
      </div>
    </header>
  );
}
