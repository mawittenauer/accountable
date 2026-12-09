import type { Board, Deal } from '../api/types';
import { applyMove, confirmMove, moveBetweenLists, neighbours, planDrop, sameNeighbours, type Lists } from './position';
import { STAGES, type Stage } from './stages';

const TODAY = '2026-12-07';

function deal(id: number, stage: Stage, value: number, probability: number, close_date: string | null = null): Deal {
  return {
    id,
    name: `D${id}`,
    stage,
    value,
    probability,
    close_date,
    expected: (value * probability) / 100,
    organization_id: null,
    organization_name: null,
    contact_id: null,
    contact_name: null,
    contact_status: null,
    position: 0,
    is_late: false,
    created_at: '',
    updated_at: '',
  };
}

function board(deals: Deal[]): Board {
  const columns = STAGES.map((stage) => {
    const ds = deals.filter((d) => d.stage === stage);
    return {
      stage,
      deals: ds,
      count: ds.length,
      value: ds.reduce((s, d) => s + d.value, 0),
      expected: ds.reduce((s, d) => s + d.expected, 0),
      more: 0,
    };
  });
  return { columns, totals: { open_count: 0, open_value: 0, expected: 0, late_count: 0 }, closed_since: '' };
}

const ids = (b: Board, stage: Stage) => b.columns.find((c) => c.stage === stage)!.deals.map((d) => d.id);
const col = (b: Board, stage: Stage) => b.columns.find((c) => c.stage === stage)!;

describe('where a dropped card goes', () => {
  const column = [1, 2, 3];
  test('top', () => expect(neighbours(column, 0)).toEqual({ before_id: null, after_id: 1 }));
  test('middle', () => expect(neighbours(column, 2)).toEqual({ before_id: 2, after_id: 3 }));
  test('bottom', () => expect(neighbours(column, 3)).toEqual({ before_id: 3, after_id: null }));
  test('empty column', () => expect(neighbours([], 0)).toEqual({ before_id: null, after_id: null }));
});

describe('moving a card', () => {
  const start = board([
    deal(1, 'new', 1000, 10),
    deal(2, 'new', 2000, 10, '2026-12-01'),
    deal(3, 'proposal', 5000, 40),
    deal(4, 'won', 9000, 100, '2026-11-01'),
  ]);

  test('across columns: stage, probability, column and board totals', () => {
    const next = applyMove(start, 1, 'proposal', 1, TODAY);
    expect(ids(next, 'new')).toEqual([2]);
    expect(ids(next, 'proposal')).toEqual([3, 1]);
    const moved = col(next, 'proposal').deals[1];
    expect(moved.stage).toBe('proposal');
    expect(moved.probability).toBe(40);
    expect(col(next, 'proposal')).toMatchObject({ count: 2, value: 6000, expected: 2400 });
    expect(col(next, 'new')).toMatchObject({ count: 1, value: 2000, expected: 200 });
    expect(next.totals).toEqual({ open_count: 3, open_value: 8000, expected: 2600, late_count: 1 });
  });

  test('within a column, to the top', () => {
    const next = applyMove(start, 2, 'new', 0, TODAY);
    expect(ids(next, 'new')).toEqual([2, 1]);
    expect(col(next, 'new').deals[0].probability).toBe(10);
  });

  test('to Won: leaves the open totals and gets a close date of today', () => {
    const next = applyMove(start, 2, 'won', 0, TODAY);
    expect(col(next, 'won').deals[0]).toMatchObject({
      stage: 'won',
      probability: 100,
      close_date: TODAY,
      is_late: false,
    });
    expect(col(next, 'won')).toMatchObject({ count: 2, value: 11000 });
    expect(next.totals).toEqual({ open_count: 2, open_value: 6000, expected: 2100, late_count: 0 });
  });

  test('into an empty column', () => {
    const next = applyMove(start, 3, 'negotiation', 0, TODAY);
    expect(ids(next, 'negotiation')).toEqual([3]);
    expect(col(next, 'negotiation').expected).toBe(3000);
  });

  test('putting the card back on failure is the board from before', () => {
    const snapshot = start;
    const next = applyMove(start, 1, 'lost', 0, TODAY);
    expect(next).not.toBe(start);
    expect(ids(snapshot, 'new')).toEqual([1, 2]); // the original is untouched, so it can be restored
    expect(ids(snapshot, 'lost')).toEqual([]);
  });

  test('the server has the last word', () => {
    const next = applyMove(start, 1, 'proposal', 0, TODAY);
    const fromServer = { ...col(next, 'proposal').deals[0], probability: 40, position: -1 };
    const totals = { open_count: 3, open_value: 8000, expected: 2600, late_count: 1 };
    const confirmed = confirmMove(next, fromServer, totals);
    expect(col(confirmed, 'proposal').deals[0].position).toBe(-1);
    expect(confirmed.totals).toBe(totals);
  });
});

describe('a drop that changes nothing', () => {
  test('is spotted among the cards shown, so a quick filter never moves a card past hidden ones', () => {
    // Column 1, 2, 3, 4 with a filter showing only 2 and 4: dropping 4 back under 2 is no move.
    expect(sameNeighbours([2, 4], 4, 2, null)).toBe(true);
    // Compared with the full column it would look like a move, and the card would jump above 3.
    expect(sameNeighbours([1, 2, 3, 4], 4, 2, null)).toBe(false);
  });

  test('a real move is still a move', () => {
    expect(sameNeighbours([2, 4], 4, null, 2)).toBe(false);
    expect(sameNeighbours([2, 4], 9, null, null)).toBe(false);
  });
});

const lists = (over: Partial<Lists>): Lists =>
  ({ ...Object.fromEntries(STAGES.map((s) => [s, []])), ...over }) as Lists;

describe('dragging across columns', () => {
  test('the card’s space leaves its column and opens at the card it is over', () => {
    const moved = moveBetweenLists(lists({ new: [1, 2], qualified: [3, 4] }), 2, 'new', 'qualified', 4);
    expect(moved.new).toEqual([1]);
    expect(moved.qualified).toEqual([3, 2, 4]);
  });

  test('over the column itself, the space opens at the bottom', () => {
    const moved = moveBetweenLists(lists({ new: [1], qualified: [3] }), 1, 'new', 'qualified', 'col-qualified');
    expect(moved.qualified).toEqual([3, 1]);
  });
});

describe('planning a drop', () => {
  const b = board([deal(1, 'new', 1, 10), deal(2, 'new', 1, 10), deal(3, 'new', 1, 10), deal(4, 'proposal', 1, 40)]);
  const shown = lists({ new: [1, 2, 3], proposal: [4] });

  test('within a column, the card goes where it was dropped, between its new neighbours', () => {
    expect(planDrop(b, shown, shown, { id: 3, from: 'new', to: 'new', overId: 1 })).toEqual({
      before_id: null,
      after_id: 1,
      index: 0,
    });
    expect(planDrop(b, shown, shown, { id: 1, from: 'new', to: 'new', overId: 2 })).toEqual({
      before_id: 2,
      after_id: 3,
      index: 1,
    });
  });

  test('back where it was is no move at all', () => {
    expect(planDrop(b, shown, shown, { id: 2, from: 'new', to: 'new', overId: 2 })).toBeNull();
  });

  test('into another column, it goes between the cards it was dragged to', () => {
    const dragged = lists({ new: [1, 3], proposal: [2, 4] });
    expect(planDrop(b, dragged, shown, { id: 2, from: 'new', to: 'proposal', overId: 2 })).toEqual({
      before_id: null,
      after_id: 4,
      index: 0,
    });
  });

  test('into an empty column, it goes to the top', () => {
    const dragged = lists({ new: [1, 3], won: [2] });
    expect(planDrop(b, dragged, shown, { id: 2, from: 'new', to: 'won', overId: 'col-won' })).toEqual({
      before_id: null,
      after_id: null,
      index: 0,
    });
  });

  test('with a quick filter hiding cards, the index counts every card in the column', () => {
    // Only 1 and 3 are shown; dropping 1 under 3 puts it after 3 in the full column 2, 3.
    const filtered = lists({ new: [1, 3] });
    expect(planDrop(b, filtered, filtered, { id: 1, from: 'new', to: 'new', overId: 3 })).toEqual({
      before_id: 3,
      after_id: null,
      index: 2,
    });
  });
});
