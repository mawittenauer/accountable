import * as Menu from '@radix-ui/react-dropdown-menu';
import { createColumnHelper, tableFeatures, useTable } from '@tanstack/react-table';
import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight, MoreHorizontal, Pencil, Search, Trash2 } from 'lucide-react';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { useList, type ListParams } from '../api/hooks';
import type { RecordKind } from '../api/types';
import { EmptyState } from './EmptyState';

export const PAGE_SIZE = 50;
export const SEARCH_DELAY_MS = 200;

export type Col<T> = {
  id: string;
  header: string;
  /** The API's sort key; leave out for columns that don't sort. */
  sort?: string;
  align?: 'right';
  cell: (row: T) => ReactNode;
};

/** Search, sort and page live in the URL, so they survive a refresh and the Back button. */
export function useTableParams(defaultSort: string, defaultDir: 'asc' | 'desc' = 'asc') {
  const [params, setParams] = useSearchParams();
  const sort = params.get('sort') ?? defaultSort;
  const dir = (params.get('dir') as 'asc' | 'desc' | null) ?? (params.get('sort') ? 'asc' : defaultDir);
  return {
    q: params.get('q') ?? '',
    sort,
    dir,
    page: Math.max(1, Number(params.get('page') ?? 1) || 1),
    get: (key: string) => params.get(key),
    set: (changes: Record<string, string | null>, resetPage = true) =>
      setParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          for (const [k, v] of Object.entries(changes)) {
            if (v === null || v === '') next.delete(k);
            else next.set(k, v);
          }
          if (resetPage) next.delete('page');
          return next;
        },
        { replace: true },
      ),
  };
}

/** The top bar's search box on table pages: waits until you stop typing, then filters. */
export function TableSearch({ noun }: { noun: string }) {
  const [params, setParams] = useSearchParams();
  const urlQ = params.get('q') ?? '';
  const [value, setValue] = useState(urlQ);
  const typed = useRef(false);

  useEffect(() => {
    if (!typed.current) setValue(urlQ); // follow the URL (Back button, Clear search)
  }, [urlQ]);

  useEffect(() => {
    if (!typed.current) return;
    const t = setTimeout(() => {
      typed.current = false;
      setParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          if (value.trim()) next.set('q', value.trim());
          else next.delete('q');
          next.delete('page');
          return next;
        },
        { replace: true },
      );
    }, SEARCH_DELAY_MS);
    return () => clearTimeout(t);
  }, [value, setParams]);

  return (
    <label className="flex w-[300px] items-center gap-2 rounded-[9px] bg-white px-3 py-[7px] shadow-[var(--shadow-panel)] focus-within:shadow-[inset_0_0_0_2px_var(--color-cerulean-deep)]">
      <Search size={15} className="muted" aria-hidden />
      <input
        id="search"
        type="search"
        aria-label={`Search ${noun}`}
        placeholder={`Search ${noun}`}
        autoComplete="off"
        className="min-w-0 flex-1 border-0 bg-transparent text-[14px] text-ink outline-none placeholder:text-ink-muted"
        value={value}
        onChange={(e) => {
          typed.current = true;
          setValue(e.target.value);
        }}
        onKeyDown={(e) => e.key === 'Escape' && (e.target as HTMLInputElement).blur()}
      />
      <kbd aria-hidden>/</kbd>
    </label>
  );
}

type Props<T extends { id: number; name: string }> = {
  kind: RecordKind;
  columns: Col<T>[];
  noun: { one: string; many: string };
  defaultSort: string;
  defaultDir?: 'asc' | 'desc';
  extraParams?: ListParams;
  filterLabel?: string;
  onAdd: () => void;
  onEdit: (row: T) => void;
  onDelete: (row: T) => void;
  toolbar?: ReactNode;
};

const features = tableFeatures({});

/** The shared table: search, sorting and paging done on the server, with a row menu (S2, S9). */
export function DataTable<T extends { id: number; name: string }>({
  kind,
  columns,
  noun,
  defaultSort,
  defaultDir,
  extraParams,
  filterLabel,
  onAdd,
  onEdit,
  onDelete,
  toolbar,
}: Props<T>) {
  const navigate = useNavigate();
  const p = useTableParams(defaultSort, defaultDir);
  const params: ListParams = {
    q: p.q || undefined,
    sort: p.sort,
    dir: p.dir,
    page: p.page,
    page_size: PAGE_SIZE,
    ...extraParams,
  };
  const { data, isLoading, isError, error } = useList<T>(kind, params);
  const rows = useMemo(() => data?.items ?? [], [data]);

  const helper = useMemo(() => createColumnHelper<typeof features, T>(), []);
  const tableColumns = useMemo(
    () => [
      ...columns.map((c) => helper.display({ id: c.id, header: c.header, cell: ({ row }) => c.cell(row.original) })),
      helper.display({
        id: 'menu',
        header: '',
        cell: ({ row }) => (
          <RowMenu
            name={row.original.name}
            onEdit={() => onEdit(row.original)}
            onDelete={() => onDelete(row.original)}
          />
        ),
      }),
    ],
    [columns, helper, onEdit, onDelete],
  );
  const table = useTable({ features, columns: tableColumns, data: rows });
  const byId = Object.fromEntries(columns.map((c) => [c.id, c]));

  const total = data?.total ?? 0;
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const first = total ? (p.page - 1) * PAGE_SIZE + 1 : 0;
  const last = Math.min(p.page * PAGE_SIZE, total);

  const toggleSort = (key: string) => {
    if (p.sort === key) p.set({ sort: key, dir: p.dir === 'asc' ? 'desc' : 'asc' });
    else p.set({ sort: key, dir: 'asc' });
  };

  let empty: ReactNode = null;
  if (!isLoading && !isError && rows.length === 0) {
    if (p.q) {
      empty = (
        <EmptyState
          title={`No ${noun.many} match “${p.q}”${filterLabel ? ` in ${filterLabel}` : ''}.`}
          action={
            <button type="button" className="btn" onClick={() => p.set({ q: null })}>
              Clear search
            </button>
          }
        />
      );
    } else if (filterLabel) {
      empty = <EmptyState title={`No ${noun.many} in ${filterLabel}.`}>Try another filter, or add one.</EmptyState>;
    } else {
      empty = (
        <EmptyState
          title={`No ${noun.many} yet.`}
          action={
            <button type="button" className="btn btn-primary" onClick={onAdd}>
              Add {noun.one}
            </button>
          }
        />
      );
    }
  }

  return (
    <section className="panel" aria-label={`${noun.many} table`}>
      {toolbar && <div className="mb-3 flex items-center gap-2">{toolbar}</div>}
      {isError ? (
        <EmptyState title={`Couldn’t load ${noun.many}.`}>{(error as Error).message}</EmptyState>
      ) : (
        <div className="overflow-x-auto">
          <table className="data-table">
            <thead>
              {table.getHeaderGroups().map((group) => (
                <tr key={group.id}>
                  {group.headers.map((header) => {
                    const col = byId[header.column.id];
                    const sorted = col?.sort && p.sort === col.sort;
                    return (
                      <th
                        key={header.id}
                        className={col?.align === 'right' ? 'r' : ''}
                        aria-sort={sorted ? (p.dir === 'asc' ? 'ascending' : 'descending') : undefined}
                        style={header.column.id === 'menu' ? { width: 44 } : undefined}
                      >
                        {col?.sort ? (
                          <button
                            type="button"
                            className="inline-flex items-center gap-1 border-0 bg-transparent p-0 font-[inherit] uppercase tracking-[inherit] text-inherit hover:text-ink"
                            onClick={() => toggleSort(col.sort!)}
                          >
                            {col.header}
                            {sorted &&
                              (p.dir === 'asc' ? (
                                <ArrowUp size={12} aria-hidden />
                              ) : (
                                <ArrowDown size={12} aria-hidden />
                              ))}
                          </button>
                        ) : (
                          (col?.header ?? <span className="sr-only">Actions</span>)
                        )}
                      </th>
                    );
                  })}
                </tr>
              ))}
            </thead>
            <tbody>
              {table.getRowModel().rows.map((row) => (
                <tr
                  key={row.original.id}
                  onClick={(e) => {
                    if ((e.target as HTMLElement).closest('button, a, [role="menu"]')) return;
                    navigate(`/${kind}/${row.original.id}`);
                  }}
                >
                  {row.getAllCells().map((cell) => (
                    <td key={cell.id} className={byId[cell.column.id]?.align === 'right' ? 'r' : ''}>
                      <table.FlexRender cell={cell} />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
          {isLoading && <p className="muted py-8 text-center text-[13px]">Loading {noun.many}…</p>}
          {empty}
        </div>
      )}
      {total > 0 && (
        <nav aria-label="Pages" className="mt-3 flex items-center justify-end gap-2 text-[12.5px]">
          <span className="muted num">
            {first.toLocaleString('en-US')}–{last.toLocaleString('en-US')} of {total.toLocaleString('en-US')}
          </span>
          <button
            type="button"
            className="icon-btn"
            aria-label="Previous page"
            disabled={p.page <= 1}
            onClick={() => p.set({ page: String(p.page - 1) }, false)}
          >
            <ChevronLeft size={16} />
          </button>
          <button
            type="button"
            className="icon-btn"
            aria-label="Next page"
            disabled={p.page >= pages}
            onClick={() => p.set({ page: String(p.page + 1) }, false)}
          >
            <ChevronRight size={16} />
          </button>
        </nav>
      )}
    </section>
  );
}

export function RowMenu({ name, onEdit, onDelete }: { name: string; onEdit: () => void; onDelete: () => void }) {
  return (
    <Menu.Root modal={false}>
      <Menu.Trigger className="icon-btn" aria-label={`Actions for ${name}`}>
        <MoreHorizontal size={16} />
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Content align="end" sideOffset={4} className="menu">
          <Menu.Item className="menu-item" onSelect={onEdit}>
            <Pencil size={14} aria-hidden /> Edit
          </Menu.Item>
          <Menu.Item className="menu-item danger" onSelect={onDelete}>
            <Trash2 size={14} aria-hidden /> Delete
          </Menu.Item>
        </Menu.Content>
      </Menu.Portal>
    </Menu.Root>
  );
}
