import { compactMoney, money } from '../lib/format';

/** Every money figure goes through here. Standalone figures say USD (spec concern 10). */
export function Money({
  value,
  usd,
  compact,
  className = '',
}: {
  value: number;
  usd?: boolean;
  compact?: boolean;
  className?: string;
}) {
  const text = compact ? compactMoney(value) : money(value);
  return (
    <span className={`num ${className}`}>
      {text}
      {usd && <small className="ml-1 font-sans text-[0.75em] font-medium opacity-75">USD</small>}
    </span>
  );
}
