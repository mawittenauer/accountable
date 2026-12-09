/** Money, dates and relative times, in one place (spec concern 10). */

const full = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
const cents = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: 2 });

/** `$12,500`, or with cents when there are any: `$1,200.50`. */
export function money(value: number, opts: { usd?: boolean } = {}): string {
  const text = Number.isInteger(value) ? full.format(value) : cents.format(value);
  return opts.usd ? `${text} USD` : text;
}

/** `$950`, `$31k`, `$1.92M`: for charts and tight spaces. */
export function compactMoney(value: number, opts: { usd?: boolean } = {}): string {
  const abs = Math.abs(value);
  const sign = value < 0 ? '-' : '';
  let text: string;
  if (abs >= 1_000_000) text = `$${trim((abs / 1_000_000).toFixed(abs >= 10_000_000 ? 1 : 2))}M`;
  else if (abs >= 1_000) text = `$${trim((abs / 1_000).toFixed(abs >= 100_000 ? 0 : abs >= 10_000 ? 0 : 1))}k`;
  else text = `$${Math.round(abs)}`;
  return `${sign}${text}${opts.usd ? ' USD' : ''}`;
}

function trim(n: string): string {
  return n.includes('.') ? n.replace(/\.?0+$/, '') : n;
}

/** The API stores times in UTC without a zone; read them as UTC. */
export function parseUtc(value: string): Date {
  return new Date(/[zZ]|[+-]\d\d:\d\d$/.test(value) ? value : `${value}Z`);
}

/** A calendar date (YYYY-MM-DD) as a local date at midnight. */
export function parseDay(value: string): Date {
  const [y, m, d] = value.split('-').map(Number);
  return new Date(y, m - 1, d);
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** `15 Feb` this year, `15 Feb ’27` in any other. */
export function shortDate(day: string | null | undefined, today: string): string {
  if (!day) return '';
  const [y, m, d] = day.split('-').map(Number);
  const thisYear = Number(today.slice(0, 4));
  return y === thisYear ? `${d} ${MONTHS[m - 1]}` : `${d} ${MONTHS[m - 1]} ’${String(y).slice(2)}`;
}

/** `15 February 2027`, for record pages. */
export function longDate(day: string | null | undefined): string {
  if (!day) return '';
  return parseDay(day).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
}

/** `Monday 7 December 2026`. */
export function fullDate(day: string): string {
  // Built from parts: browsers differ on whether a comma follows the weekday.
  const weekday = parseDay(day).toLocaleDateString('en-GB', { weekday: 'long' });
  return `${weekday} ${longDate(day)}`;
}

/** The exact time, for tooltips. */
export function exactTime(value: string): string {
  return parseUtc(value).toLocaleString('en-GB', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

/** `Just now`, `40 minutes ago`, `2 hours ago`, `Yesterday`, `3 days ago`, then a date. */
export function relativeTime(value: string, now: Date = new Date()): string {
  const then = parseUtc(value);
  const minutes = Math.round((now.getTime() - then.getTime()) / 60_000);
  if (minutes < 1) return 'Just now';
  if (minutes < 60) return `${minutes} minute${minutes === 1 ? '' : 's'} ago`;
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const days = Math.ceil((startOfToday - then.getTime()) / 86_400_000);
  if (days <= 0) {
    const hours = Math.floor(minutes / 60);
    return `${hours} hour${hours === 1 ? '' : 's'} ago`;
  }
  if (days === 1) return 'Yesterday';
  if (days < 7) return `${days} days ago`;
  const y = now.getFullYear();
  const day = `${then.getFullYear()}-${String(then.getMonth() + 1).padStart(2, '0')}-${String(then.getDate()).padStart(2, '0')}`;
  return shortDate(day, `${y}-01-01`);
}

/** Days from today to a date: negative when it has passed. */
export function daysFrom(today: string, day: string): number {
  return Math.round((parseDay(day).getTime() - parseDay(today).getTime()) / 86_400_000);
}

/** A follow-up's due label: `7d overdue`, `Today`, `Tomorrow` or `10 Dec`. */
export function dueLabel(day: string, today: string): { text: string; overdue: boolean } {
  const days = daysFrom(today, day);
  if (days < 0) return { text: `${-days}d overdue`, overdue: true };
  if (days === 0) return { text: 'Today', overdue: false };
  if (days === 1) return { text: 'Tomorrow', overdue: false };
  return { text: shortDate(day, today), overdue: false };
}

export function percent(share: number): string {
  return `${Math.round(share * 100)}%`;
}

export function plural(n: number, one: string, many = `${one}s`): string {
  return `${n.toLocaleString('en-US')} ${n === 1 ? one : many}`;
}

export function initials(name: string | null | undefined): string {
  if (!name) return '';
  const parts = name.trim().split(/\s+/);
  return ((parts[0]?.[0] ?? '') + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toUpperCase();
}
