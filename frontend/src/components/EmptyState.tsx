import type { ReactNode } from 'react';

export function EmptyState({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-2 py-12 text-center" role="status">
      <p className="text-[15px] font-semibold">{title}</p>
      {children && <p className="muted max-w-md text-[13px]">{children}</p>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}
