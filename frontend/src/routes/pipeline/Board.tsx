import {
  closestCorners,
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  pointerWithin,
  type CollisionDetection,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent,
  type KeyboardCoordinateGetter,
} from '@dnd-kit/core';
import { arrayMove, sortableKeyboardCoordinates } from '@dnd-kit/sortable';
import { useQueryClient } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import { toast } from 'sonner';
import { useMoveDeal, usePipeline, useToday } from '../../api/hooks';
import type { Board as BoardData, Deal } from '../../api/types';
import { EmptyState } from '../../components/EmptyState';
import { SummaryBand, Figure } from '../../components/layout/SummaryBand';
import { TopBar } from '../../components/layout/TopBar';
import { useDialogs } from '../../components/RecordDialog';
import { compactMoney, longDate } from '../../lib/format';
import { applyMove, confirmMove, neighbours, sameNeighbours } from '../../lib/position';
import { OPEN_STAGES, STAGE_COLOR, STAGE_LABEL, STAGES, type Stage } from '../../lib/stages';
import { Column } from './Column';
import { CardBody } from './DealCard';
import { matches, QuickFilters, type QuickFilter } from './QuickFilters';

type Lists = Record<Stage, number[]>;

/**
 * Where the pointer is wins: the lifted card is wider than the Won and Lost columns, so its
 * corners alone would pick the wrong column. Cards beat their column; the keyboard falls back
 * to the closest corners.
 */
const boardCollisions: CollisionDetection = (args) => {
  const hits = pointerWithin(args);
  if (hits.length) {
    const cards = hits.filter((h) => !String(h.id).startsWith('col-'));
    return cards.length ? cards : hits;
  }
  return closestCorners(args);
};

/** Up and down move within a column; left and right jump to the top of the next column. */
const boardKeyboardCoordinates: KeyboardCoordinateGetter = (event, args) => {
  if (event.code !== 'ArrowLeft' && event.code !== 'ArrowRight') return sortableKeyboardCoordinates(event, args);
  event.preventDefault();
  const { collisionRect, droppableRects, droppableContainers } = args.context;
  if (!collisionRect) return undefined;
  const columns = droppableContainers
    .getEnabled()
    .filter((c) => String(c.id).startsWith('col-'))
    .map((c) => droppableRects.get(c.id))
    .filter((r): r is NonNullable<typeof r> => !!r)
    .sort((a, b) => a.left - b.left);
  const centre = collisionRect.left + collisionRect.width / 2;
  const target =
    event.code === 'ArrowRight'
      ? columns.find((r) => r.left > centre)
      : [...columns].reverse().find((r) => r.left + r.width < centre);
  if (!target) return undefined;
  return { x: target.left + (target.width - collisionRect.width) / 2, y: target.top + 2 };
};

function listsOf(board: BoardData, filter: QuickFilter, today: string): Lists {
  return Object.fromEntries(
    board.columns.map((c) => [c.stage, c.deals.filter((d) => matches(filter, d, today)).map((d) => d.id)]),
  ) as Lists;
}

export function Board() {
  const { data: board, isLoading, isError, error } = usePipeline();
  const today = useToday();
  const dialogs = useDialogs();
  const client = useQueryClient();
  const move = useMoveDeal();
  const [filter, setFilter] = useState<QuickFilter>('all');
  const [dragging, setDragging] = useState<{ id: number; from: Stage; lists: Lists } | null>(null);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, {
      coordinateGetter: boardKeyboardCoordinates,
      keyboardCodes: { start: ['Space'], cancel: ['Escape'], end: ['Space', 'Enter'] },
    }),
  );

  const byId = useMemo(() => {
    const map = new Map<number, Deal>();
    board?.columns.forEach((c) => c.deals.forEach((d) => map.set(d.id, d)));
    return map;
  }, [board]);

  if (isError) return <EmptyState title="Couldn’t load the board.">{(error as Error).message}</EmptyState>;
  if (isLoading || !board) return <TopBar title="Pipeline" />;

  const lists = dragging?.lists ?? listsOf(board, filter, today);
  const stageOf = (id: string | number): Stage | null => {
    if (typeof id === 'string' && id.startsWith('col-')) return id.slice(4) as Stage;
    return (Object.keys(lists) as Stage[]).find((s) => lists[s].includes(id as number)) ?? null;
  };

  const onDragStart = ({ active }: DragStartEvent) => {
    const id = active.id as number;
    setDragging({ id, from: byId.get(id)!.stage, lists: listsOf(board, filter, today) });
  };

  // Moving across columns while dragging: the card's space follows the pointer.
  const onDragOver = ({ active, over }: DragOverEvent) => {
    if (!over || !dragging) return;
    const from = stageOf(active.id);
    const to = stageOf(over.id);
    if (!from || !to || from === to) return;
    setDragging((d) => {
      if (!d) return d;
      const source = d.lists[from].filter((x) => x !== active.id);
      const target = [...d.lists[to]];
      const overIndex = target.indexOf(over.id as number);
      target.splice(overIndex >= 0 ? overIndex : target.length, 0, active.id as number);
      return { ...d, lists: { ...d.lists, [from]: source, [to]: target } };
    });
  };

  const onDragEnd = ({ active, over }: DragEndEvent) => {
    const state = dragging;
    setDragging(null);
    if (!over || !state) return;
    const id = active.id as number;
    const to = stageOf(over.id);
    if (!to) return;
    let column = state.lists[to];
    const oldIndex = column.indexOf(id);
    const overIndex = column.indexOf(over.id as number);
    if (oldIndex >= 0 && overIndex >= 0 && oldIndex !== overIndex) column = arrayMove(column, oldIndex, overIndex);
    const shown = column.filter((x) => x !== id);
    const { before_id, after_id } = neighbours(shown, column.indexOf(id));

    // Nothing changed: same column, same neighbours among the cards shown. A quick filter can
    // hide cards, so compare with the shown list, not the full column, or a drop back in place
    // would move the card past the hidden ones.
    if (to === state.from && sameNeighbours(listsOf(board, filter, today)[to], id, before_id, after_id)) return;

    // The index in the full column (filters may hide cards), counted without the card.
    const full = board.columns.find((c) => c.stage === to)!.deals.map((d) => d.id).filter((x) => x !== id);
    const index = before_id !== null ? full.indexOf(before_id) + 1 : after_id !== null ? full.indexOf(after_id) : 0;

    const snapshot = board;
    const deal = byId.get(id)!;
    client.cancelQueries({ queryKey: ['pipeline'] });
    client.setQueryData(['pipeline'], applyMove(snapshot, id, to, index, today));
    move.mutate(
      { id, stage: to, before_id, after_id },
      {
        onSuccess: (result) => {
          client.setQueryData<BoardData>(['pipeline'], (b) => (b ? confirmMove(b, result.deal, result.totals) : b));
          if (to !== state.from) {
            const parts = [`${deal.name} moved to ${STAGE_LABEL[to]}.`];
            if (to === 'won' || to === 'lost') parts.push(`Close date set to ${longDate(result.deal.close_date)}.`);
            if (result.contact) parts.push(`${result.contact.name} is now a customer.`);
            toast.success(parts.join(' '));
          }
        },
        onError: (e) => {
          client.setQueryData(['pipeline'], snapshot);
          toast.error(`Couldn’t move ${deal.name}, so it’s back where it was. ${e.message}`);
        },
      },
    );
  };

  const t = board.totals;
  const openColumns = board.columns.filter((c) => (OPEN_STAGES as readonly Stage[]).includes(c.stage));
  const active = dragging ? byId.get(dragging.id) : null;

  return (
    <>
      <TopBar title="Pipeline" add={{ label: 'Add deal', onClick: () => dialogs.open({ kind: 'deals' }) }} />
      <SummaryBand label="Pipeline summary" className="flex items-center gap-9 !py-4">
        <Figure label="Open pipeline" value={t.open_value} />
        <Figure label="Expected revenue" value={t.expected} />
        <div>
          <div className="k">Open deals</div>
          <div className="v" data-testid="open-count">
            {t.open_count}
            <small className="alert !ml-2.5">{t.late_count} late</small>
          </div>
        </div>
        <ol className="m-0 ml-auto flex list-none gap-1 p-0" aria-label="Open stages">
          {openColumns.map((c, i) => (
            <li
              key={c.stage}
              className="min-w-[120px] bg-sea-mist/10 py-2 pr-[18px]"
              style={{
                paddingLeft: i === 0 ? 14 : 22,
                borderRadius: i === 0 ? '8px 0 0 8px' : 0,
                clipPath:
                  i === 0
                    ? 'polygon(0 0, calc(100% - 10px) 0, 100% 50%, calc(100% - 10px) 100%, 0 100%)'
                    : 'polygon(0 0, calc(100% - 10px) 0, 100% 50%, calc(100% - 10px) 100%, 0 100%, 10px 50%)',
              }}
            >
              <div className="flex items-center gap-1.5 text-[12px] text-sea-mist">
                <span className="dot" style={{ background: STAGE_COLOR[c.stage] }} aria-hidden />
                {STAGE_LABEL[c.stage]} · {c.count}
              </div>
              <div className="num text-[14px] font-semibold text-white">{compactMoney(c.value)}</div>
            </li>
          ))}
        </ol>
      </SummaryBand>
      <QuickFilters value={filter} onChange={setFilter} lateCount={t.late_count} />
      <DndContext
        sensors={sensors}
        collisionDetection={boardCollisions}
        // Scroll the board sideways only near its very edge, so Won (the last column in view) stays a target.
        autoScroll={{ threshold: { x: 0.04, y: 0.15 } }}
        onDragStart={onDragStart}
        onDragOver={onDragOver}
        onDragEnd={onDragEnd}
        onDragCancel={() => setDragging(null)}
        accessibility={{
          screenReaderInstructions: {
            draggable: 'To pick up a deal, press Space. Use the arrow keys to move it, Space to drop it, or Escape to cancel.',
          },
        }}
      >
        <div className="overflow-x-auto pb-2">
          <div className="grid items-start gap-3" style={{ gridTemplateColumns: 'repeat(4, minmax(270px, 1fr)) 200px 200px' }}>
            {STAGES.map((stage) => {
              const column = board.columns.find((c) => c.stage === stage)!;
              const deals = lists[stage].map((id) => byId.get(id)!).filter(Boolean);
              return (
                <Column
                  key={stage}
                  column={column}
                  deals={deals}
                  today={today}
                  onAdd={() => dialogs.open({ kind: 'deals', defaults: { stage } })}
                />
              );
            })}
          </div>
        </div>
        <DragOverlay dropAnimation={null}>{active ? <CardBody deal={active} today={today} lifted /> : null}</DragOverlay>
      </DndContext>
    </>
  );
}
