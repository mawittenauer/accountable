import type { Deal } from '../../api/types';

export type QuickFilter = 'all' | 'late' | 'month' | 'big';

export function matches(filter: QuickFilter, deal: Deal, today: string): boolean {
  if (filter === 'late') return deal.is_late;
  if (filter === 'month') return !!deal.close_date && deal.close_date.slice(0, 7) === today.slice(0, 7);
  if (filter === 'big') return deal.value > 50_000;
  return true;
}

export function QuickFilters({
  value,
  onChange,
  lateCount,
}: {
  value: QuickFilter;
  onChange: (f: QuickFilter) => void;
  lateCount: number;
}) {
  const chips: { id: QuickFilter; label: string }[] = [
    { id: 'all', label: 'All open deals' },
    { id: 'late', label: `Late only · ${lateCount}` },
    { id: 'month', label: 'Closing this month' },
    { id: 'big', label: 'Over $50k' },
  ];
  return (
    <div className="mb-3.5 flex items-center gap-2">
      <div role="group" aria-label="Quick filters" className="flex gap-2">
        {chips.map((c) => (
          <button
            key={c.id}
            type="button"
            className="chip"
            aria-pressed={value === c.id}
            onClick={() => onChange(value === c.id ? 'all' : c.id)}
          >
            {c.id === 'late' && <span className="dot bg-raspberry" aria-hidden />}
            {c.label}
          </button>
        ))}
      </div>
      <p className="muted ml-auto text-[12px]">
        Drag cards to change stage · <kbd>Space</kbd> to pick up with the keyboard, arrows to move, <kbd>Space</kbd> to
        drop
      </p>
    </div>
  );
}
