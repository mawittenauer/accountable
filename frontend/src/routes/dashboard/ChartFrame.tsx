import { useState, type ReactNode } from 'react';

/**
 * A chart with a "Table" view beside it, so no figure depends on colour or hover alone.
 * `onBand` is for a chart on the Midnight summary band, which looks the same in both modes.
 */
export function ChartFrame({
  title,
  sub,
  legend,
  chart,
  table,
  onBand = false,
  className = '',
}: {
  title: string;
  sub?: ReactNode;
  legend?: ReactNode;
  chart: ReactNode;
  table: ReactNode;
  onBand?: boolean;
  className?: string;
}) {
  const [view, setView] = useState<'chart' | 'table'>('chart');
  return (
    <section aria-label={title} className={className}>
      <div className="mb-3 flex items-center justify-between gap-3">
        <h2 className={`text-[15px] font-semibold ${onBand ? 'text-on-band' : ''}`}>{title}</h2>
        <div className="flex items-center gap-3">
          {legend}
          {sub && <span className={`text-[12px] ${onBand ? 'text-sea-mist/75' : 'text-ink-muted'}`}>{sub}</span>}
          <button
            type="button"
            className={`rounded-md border-0 px-2 py-0.5 text-[11.5px] font-semibold ${
              onBand ? 'bg-on-band/10 text-sea-mist hover:bg-on-band/20' : 'bg-ink/6 text-ink-muted hover:bg-ink/10'
            }`}
            aria-pressed={view === 'table'}
            onClick={() => setView(view === 'chart' ? 'table' : 'chart')}
          >
            {view === 'chart' ? 'Table' : 'Chart'}
          </button>
        </div>
      </div>
      {view === 'chart' ? chart : <div className="max-h-[320px] overflow-auto">{table}</div>}
    </section>
  );
}

export function Legend({ items, onBand }: { items: { label: string; color: string }[]; onBand?: boolean }) {
  return (
    <ul className={`m-0 flex list-none gap-3.5 p-0 text-[12px] ${onBand ? 'text-sea-mist/75' : 'text-ink-muted'}`}>
      {items.map((i) => (
        <li key={i.label} className="inline-flex items-center gap-1.5">
          <i className="inline-block h-2.5 w-2.5 rounded-[3px]" style={{ background: i.color }} aria-hidden />
          {i.label}
        </li>
      ))}
    </ul>
  );
}

export function FigureTable({ head, rows, onBand }: { head: string[]; rows: ReactNode[][]; onBand?: boolean }) {
  return (
    <table
      className={`data-table ${onBand ? 'text-on-band [&_th]:text-sea-mist/80 [&_td]:shadow-[0_-1px_0_var(--color-on-band-table-line)]' : ''}`}
    >
      <thead>
        <tr>
          {head.map((h, i) => (
            <th key={h} className={i > 0 ? 'r' : ''}>
              {h}
            </th>
          ))}
        </tr>
      </thead>
      <tbody className="[&_tr]:cursor-default">
        {rows.map((r, i) => (
          <tr key={i}>
            {r.map((cell, j) => (
              <td key={j} className={j > 0 ? 'r num' : ''}>
                {cell}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const monthName = (ym: string) => MONTHS[Number(ym.slice(5, 7)) - 1];
export const monthLong = (ym: string) =>
  new Date(Number(ym.slice(0, 4)), Number(ym.slice(5, 7)) - 1, 1).toLocaleDateString('en-GB', {
    month: 'long',
    year: 'numeric',
  });
