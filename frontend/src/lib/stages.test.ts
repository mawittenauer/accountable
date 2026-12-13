import { isLate, isOpen, PROBABILITY, STAGE_COLOR, STAGES, stageTint } from './stages';

test('stage order', () => {
  expect(STAGES).toEqual(['new', 'qualified', 'proposal', 'negotiation', 'won', 'lost']);
});

test('every stage has a colour token, and a tint built from it', () => {
  for (const stage of STAGES) {
    expect(STAGE_COLOR[stage]).toBe(`var(--st-${stage})`);
    expect(stageTint(stage, 12)).toBe(`color-mix(in srgb, var(--st-${stage}) 12%, transparent)`);
  }
});

test('usual probabilities', () => {
  expect(PROBABILITY).toEqual({ new: 10, qualified: 20, proposal: 40, negotiation: 60, won: 100, lost: 0 });
});

test('the late rule', () => {
  const today = '2026-12-07';
  expect(isLate('proposal', '2026-12-06', today)).toBe(true);
  expect(isLate('proposal', '2026-12-07', today)).toBe(false);
  expect(isLate('new', null, today)).toBe(false);
  expect(isLate('won', '2026-01-01', today)).toBe(false);
  expect(isLate('lost', '2026-01-01', today)).toBe(false);
  expect(isOpen('negotiation')).toBe(true);
  expect(isOpen('won')).toBe(false);
});
