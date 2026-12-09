import { Pencil, Trash2 } from 'lucide-react';
import type { ReactNode } from 'react';

/** The label and value pairs on a record page. */
export function DetailList({ items }: { items: [string, ReactNode][] }) {
  return (
    <dl className="grid grid-cols-[130px_1fr] gap-x-4 gap-y-2.5 text-[13.5px]">
      {items.map(([label, value]) => (
        <div key={label} className="contents">
          <dt className="muted">{label}</dt>
          <dd className="m-0 min-w-0 break-words">{value || <span className="muted">—</span>}</dd>
        </div>
      ))}
    </dl>
  );
}

export function RecordActions({ noun, onEdit, onDelete }: { noun: string; onEdit: () => void; onDelete: () => void }) {
  return (
    <>
      <button type="button" className="btn" onClick={onEdit}>
        <Pencil aria-hidden /> Edit
      </button>
      <button type="button" className="btn" onClick={onDelete} aria-label={`Delete ${noun}`}>
        <Trash2 aria-hidden /> Delete
      </button>
    </>
  );
}

export function Panel({
  title,
  sub,
  action,
  children,
  className = '',
}: {
  title: string;
  sub?: ReactNode;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={`panel ${className}`} aria-label={title}>
      <div className="panel-head">
        <h2 className="panel-title">{title}</h2>
        <div className="flex items-center gap-2">
          {sub && <span className="panel-sub">{sub}</span>}
          {action}
        </div>
      </div>
      {children}
    </section>
  );
}
