import { useDroppable } from '@dnd-kit/core';
import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { Plus } from 'lucide-react';
import { Link } from 'react-router';
import type { Column as ColumnData, Deal } from '../../api/types';
import { compactMoney, money } from '../../lib/format';
import { isOpen, STAGE_COLOR, STAGE_LABEL, stageTint } from '../../lib/stages';
import { DealCard } from './DealCard';

export function Column({
  column,
  deals,
  today,
  onAdd,
}: {
  column: ColumnData;
  deals: Deal[];
  today: string;
  onAdd: () => void;
}) {
  const open = isOpen(column.stage);
  const color = STAGE_COLOR[column.stage];
  const { setNodeRef } = useDroppable({ id: `col-${column.stage}`, data: { stage: column.stage } });
  const label = STAGE_LABEL[column.stage];
  return (
    <section
      aria-label={`${label} column`}
      data-stage={column.stage}
      className="overflow-hidden rounded-2xl bg-panel shadow-[var(--shadow-panel)]"
    >
      <header className="px-3.5 pt-3 pb-2.5" style={{ background: stageTint(column.stage, 14) }}>
        <div className="flex items-center gap-2 font-bold">
          <span className="dot" style={{ background: color }} aria-hidden />
          <h2 className="text-[14px]">{label}</h2>
          <span className="num text-[12px] font-semibold text-ink-muted" data-testid="column-count">
            {column.count}
          </span>
          {open && (
            <button
              type="button"
              className="icon-btn ml-auto h-5 w-5"
              aria-label={`Add deal in ${label}`}
              onClick={onAdd}
            >
              <Plus size={16} />
            </button>
          )}
        </div>
        <p className="num mt-[3px] text-[12px] text-ink-muted" data-testid="column-totals">
          {open ? (
            <>
              <b className="font-semibold text-ink">{money(column.value)}</b> · exp.{' '}
              <b className="font-semibold text-ink">{compactMoney(column.expected)}</b> USD
            </>
          ) : (
            <>
              <b className="font-semibold text-ink">{money(column.value)}</b> USD · 90 days
            </>
          )}
        </p>
      </header>
      <SortableContext id={column.stage} items={deals.map((d) => d.id)} strategy={verticalListSortingStrategy}>
        <ul ref={setNodeRef} className="m-0 flex min-h-16 list-none flex-col gap-1 p-1.5">
          {deals.map((deal) => (
            <DealCard key={deal.id} deal={deal} today={today} column={column.stage} />
          ))}
          {deals.length === 0 && <li className="muted px-2.5 py-4 text-center text-[12px]">Drop a deal here</li>}
        </ul>
      </SortableContext>
      {column.more > 0 && (
        <Link
          to={`/deals?stage=${column.stage}&sort=close_date&dir=desc`}
          className="link block pt-2 pb-3 text-center text-[12.5px]"
        >
          {column.more} more in Deals
        </Link>
      )}
    </section>
  );
}
