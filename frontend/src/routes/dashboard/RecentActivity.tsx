import { Link } from 'react-router';
import type { Activity } from '../../api/types';
import { When, TypeIcon } from '../../components/Timeline';

function describe(a: Activity): string {
  if (a.kind === 'status_change') return `${a.contact_name ?? 'A contact'} became a customer`;
  if (a.kind === 'stage_change' && a.deal_name)
    return `${a.deal_name} ${a.description[0].toLowerCase()}${a.description.slice(1)}`;
  return a.description;
}

export function RecentActivity({ recent }: { recent: Activity[] }) {
  return (
    <section className="panel col-span-5" aria-label="Recent activity">
      <div className="panel-head">
        <h2 className="panel-title">Recent activity</h2>
        <span className="panel-sub">All records</span>
      </div>
      <ol className="m-0 flex list-none flex-col gap-0.5 p-0">
        {recent.map((a) => {
          const to = a.deal_id ? `/deals/${a.deal_id}` : `/contacts/${a.contact_id}`;
          const context = a.deal_id ? a.deal_name : a.contact_name;
          return (
            <li key={a.id} className="grid grid-cols-[26px_1fr] gap-2.5 py-[7px]">
              <TypeIcon kind={a.kind} />
              <div className="min-w-0">
                <Link to={to} className="block text-[13px] leading-snug hover:underline">
                  {describe(a)}
                </Link>
                <p className="muted text-[12px]">
                  {context} · <When at={a.occurred_at} />
                </p>
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
