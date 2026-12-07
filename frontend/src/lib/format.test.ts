import { compactMoney, dueLabel, initials, money, relativeTime, shortDate } from './format';

describe('money', () => {
  test('full', () => {
    expect(money(12500)).toBe('$12,500');
    expect(money(0)).toBe('$0');
    expect(money(1200.5)).toBe('$1,200.50');
  });
  test('with USD', () => {
    expect(money(869800, { usd: true })).toBe('$869,800 USD');
  });
  test('compact', () => {
    expect(compactMoney(950)).toBe('$950');
    expect(compactMoney(31000)).toBe('$31k');
    expect(compactMoney(1500)).toBe('$1.5k');
    expect(compactMoney(145300)).toBe('$145k');
    expect(compactMoney(1_920_000)).toBe('$1.92M');
    expect(compactMoney(1_400_000)).toBe('$1.4M');
    expect(compactMoney(31000, { usd: true })).toBe('$31k USD');
  });
});

describe('dates', () => {
  test('this year and other years', () => {
    expect(shortDate('2026-12-22', '2026-12-07')).toBe('22 Dec');
    expect(shortDate('2027-02-15', '2026-12-07')).toBe('15 Feb ’27');
    expect(shortDate(null, '2026-12-07')).toBe('');
  });
  test('due labels', () => {
    expect(dueLabel('2026-11-30', '2026-12-07')).toEqual({ text: '7d overdue', overdue: true });
    expect(dueLabel('2026-12-07', '2026-12-07')).toEqual({ text: 'Today', overdue: false });
    expect(dueLabel('2026-12-08', '2026-12-07')).toEqual({ text: 'Tomorrow', overdue: false });
    expect(dueLabel('2026-12-10', '2026-12-07')).toEqual({ text: '10 Dec', overdue: false });
  });
});

describe('relative times', () => {
  const now = new Date('2026-12-07T15:00:00Z');
  test('recent', () => {
    expect(relativeTime('2026-12-07T14:59:40', now)).toBe('Just now');
    expect(relativeTime('2026-12-07T14:20:00', now)).toBe('40 minutes ago');
    expect(relativeTime('2026-12-07T13:00:00', now)).toBe('2 hours ago');
  });
  test('days', () => {
    expect(relativeTime('2026-12-06T09:00:00', now)).toBe('Yesterday');
    expect(relativeTime('2026-12-04T09:00:00', now)).toBe('3 days ago');
    expect(relativeTime('2026-11-02T09:00:00', now)).toBe('2 Nov');
    expect(relativeTime('2025-11-02T09:00:00', now)).toBe('2 Nov ’25');
  });
  test('reads API times as UTC', () => {
    expect(relativeTime('2026-12-07T14:20:00Z', now)).toBe('40 minutes ago');
  });
});

test('initials', () => {
  expect(initials('Ada Lovelace')).toBe('AL');
  expect(initials('Cher')).toBe('C');
  expect(initials('Mary Ann Evans')).toBe('ME');
});
