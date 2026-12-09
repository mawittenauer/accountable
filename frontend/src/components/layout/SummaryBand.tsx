import type { ReactNode } from 'react';
import { Money } from '../Money';

/** The Midnight band that holds the headline figures on the dashboard and the board. */
export function SummaryBand({
  children,
  className = '',
  label,
}: {
  children: ReactNode;
  className?: string;
  label: string;
}) {
  return (
    <section aria-label={label} className={`band mb-4 ${className}`}>
      {children}
    </section>
  );
}

export function Figure({
  label,
  value,
  detail,
  compact,
}: {
  label: string;
  value: number;
  detail?: ReactNode;
  compact?: boolean;
}) {
  return (
    <div>
      <div className="k">{label}</div>
      <div className="v">
        <Money value={value} compact={compact} />
        <small>USD</small>
      </div>
      {detail && <div className="d">{detail}</div>}
    </div>
  );
}
