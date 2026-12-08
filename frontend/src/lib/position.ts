/** Where a dropped card goes, and the board worked out in the browser for instant updates (B6, B14). */

import type { Board, Column, Deal, Totals } from '../api/types';
import { isOpen, PROBABILITY, type Stage } from './stages';

/** The neighbours the server needs: the card above (before_id) and below (after_id). */
export function neighbours(columnIds: number[], index: number): { before_id: number | null; after_id: number | null } {
  return {
    before_id: index > 0 ? columnIds[index - 1] : null,
    after_id: index < columnIds.length ? columnIds[index] : null,
  };
}

/** True when a dropped the card already sits between before_id and after_id in this list. */
export function sameNeighbours(list: number[], id: number, before_id: number | null, after_id: number | null): boolean {
  const at = list.indexOf(id);
  if (at < 0) return false;
  return before_id === (list[at - 1] ?? null) && after_id === (list[at + 1] ?? null);
}

function expectedOf(deal: Pick<Deal, 'value' | 'probability'>): number {
  return Math.round(deal.value * deal.probability) / 100;
}

function columnFigures(deals: Deal[]): Pick<Column, 'count' | 'value' | 'expected'> {
  return {
    count: deals.length,
    value: deals.reduce((sum, d) => sum + d.value, 0),
    expected: Math.round(deals.reduce((sum, d) => sum + expectedOf(d), 0) * 100) / 100,
  };
}

/** Board totals: open deals only (B6). */
export function boardTotals(columns: Column[], today: string): Totals {
  const open = columns.filter((c) => isOpen(c.stage)).flatMap((c) => c.deals);
  return {
    open_count: open.length,
    open_value: open.reduce((sum, d) => sum + d.value, 0),
    expected: Math.round(open.reduce((sum, d) => sum + expectedOf(d), 0) * 100) / 100,
    late_count: open.filter((d) => !!d.close_date && d.close_date < today).length,
  };
}

/**
 * The board after moving a card, before the server replies: new stage, the stage's
 * probability, a close date of today for Won or Lost, and every total recomputed.
 * `index` is the card's place in the target column, counted without the card itself.
 */
export function applyMove(board: Board, dealId: number, toStage: Stage, index: number, today: string): Board {
  const from = board.columns.find((c) => c.deals.some((d) => d.id === dealId));
  if (!from) return board;
  const card = from.deals.find((d) => d.id === dealId)!;
  const changed = card.stage !== toStage;
  const moved: Deal = { ...card };
  if (changed) {
    moved.stage = toStage;
    moved.probability = PROBABILITY[toStage];
    if (toStage === 'won' || toStage === 'lost') moved.close_date = today;
  }
  if (isOpen(toStage)) moved.expected = expectedOf(moved);
  moved.is_late = isOpen(toStage) && !!moved.close_date && moved.close_date < today;

  const columns = board.columns.map((column) => {
    let deals = column.deals.filter((d) => d.id !== dealId);
    if (column.stage === toStage) {
      const at = Math.max(0, Math.min(index, deals.length));
      deals = [...deals.slice(0, at), moved, ...deals.slice(at)];
    }
    if (deals === column.deals || (column.stage !== toStage && column.stage !== from.stage)) return column;
    return { ...column, deals, ...columnFigures(deals) };
  });
  return { ...board, columns, totals: boardTotals(columns, today) };
}

/** Swap the server's version of the card in, keeping the order shown. */
export function confirmMove(board: Board, deal: Deal, totals: Totals): Board {
  const columns = board.columns.map((column) => {
    if (!column.deals.some((d) => d.id === deal.id)) return column;
    const deals = column.deals.map((d) => (d.id === deal.id ? deal : d));
    return { ...column, deals, ...columnFigures(deals) };
  });
  return { ...board, columns, totals };
}
