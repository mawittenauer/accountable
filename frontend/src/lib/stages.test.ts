import { isLate, isOpen, PROBABILITY, STAGE_COLOR, STAGES } from './stages';

test('stage order', () => {
  expect(STAGES).toEqual(['new', 'qualified', 'proposal', 'negotiation', 'won', 'lost']);
});

test('colours follow spec concern 4', () => {
  expect(STAGE_COLOR).toEqual({
    new: '#118AB2',
    qualified: '#FFC145',
    proposal: '#F78C6B',
    negotiation: '#0B5D74',
    won: '#06D6A0',
    lost: '#5B7680',
  });
  expect(Object.values(STAGE_COLOR)).not.toContain('#EF476F'); // Raspberry is for alerts only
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
