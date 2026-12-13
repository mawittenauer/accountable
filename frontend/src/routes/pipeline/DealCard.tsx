import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { useNavigate } from 'react-router';
import type { Deal } from '../../api/types';
import { LateBadge } from '../../components/Badge';
import { Money } from '../../components/Money';
import { initials, shortDate } from '../../lib/format';
import { isOpen, STAGE_COLOR, stageTint } from '../../lib/stages';

/** A card as a compact row: name and value, organization and close date, then the probability meter. */
export function CardBody({ deal, today, lifted = false }: { deal: Deal; today: string; lifted?: boolean }) {
  const open = isOpen(deal.stage);
  const color = STAGE_COLOR[deal.stage];
  return (
    <div
      className={`grid grid-cols-[1fr_auto] gap-x-2.5 gap-y-px rounded-[10px] px-2.5 py-[9px] ${lifted ? 'bg-panel' : 'hover:bg-bg'}`}
      style={lifted ? { boxShadow: 'var(--shadow-lifted)', transform: 'rotate(-1.5deg)' } : undefined}
    >
      <span className="truncate text-[13.5px] font-semibold">{deal.name}</span>
      <Money value={deal.value} compact={!open} className="text-right text-[13px] font-semibold" />
      <span className="muted truncate text-[12px]">
        {deal.organization_name}
        {open && deal.contact_name && (
          <>
            {deal.organization_name ? ' · ' : ''}
            <abbr title={deal.contact_name} className="no-underline">
              {initials(deal.contact_name)}
            </abbr>
          </>
        )}
      </span>
      <span className="flex items-center justify-end gap-1.5 whitespace-nowrap">
        {deal.is_late && <LateBadge />}
        <span className={`num text-[12px] ${deal.is_late ? 'font-semibold text-raspberry-deep' : 'muted'}`}>
          {shortDate(deal.close_date, today)}
        </span>
      </span>
      {open && (
        <span className="num col-span-2 mt-[7px] flex items-center gap-2 text-[11px] text-ink-muted">
          <span className="h-1 flex-1 rounded-sm bg-ink/7" aria-hidden>
            <span className="block h-full rounded-sm" style={{ width: `${deal.probability}%`, background: color }} />
          </span>
          <span>{deal.probability}%</span>
        </span>
      )}
    </div>
  );
}

export function DealCard({ deal, today, column }: { deal: Deal; today: string; column: Deal['stage'] }) {
  const navigate = useNavigate();
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({
    id: deal.id,
    data: { stage: deal.stage },
  });
  const style = { transform: CSS.Translate.toString(transform), transition };
  if (isDragging) {
    // Where the card will land: a tinted space in the column's colour.
    return (
      <li
        ref={setNodeRef}
        style={{ ...style, height: 58, background: stageTint(column, 12) }}
        className="rounded-[10px]"
        aria-hidden
      />
    );
  }
  // The list item stays a list item; the card inside it is the button you drag or open.
  return (
    <li ref={setNodeRef} style={style} data-deal-id={deal.id}>
      <div
        ref={setActivatorNodeRef}
        {...attributes}
        {...listeners}
        role="button"
        tabIndex={0}
        aria-roledescription="deal card"
        aria-label={`${deal.name}${deal.is_late ? ', late' : ''}`}
        className="cursor-grab touch-none rounded-[10px] outline-none focus-visible:outline-2 focus-visible:outline-cerulean-deep"
        onClick={() => navigate(`/deals/${deal.id}`)}
        onKeyDown={(e) => {
          listeners?.onKeyDown?.(e);
          if (e.key === 'Enter' && !e.defaultPrevented) navigate(`/deals/${deal.id}`);
        }}
      >
        <CardBody deal={deal} today={today} />
      </div>
    </li>
  );
}
