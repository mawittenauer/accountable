import { Link } from 'react-router';
import { toast } from 'sonner';
import { useMarkDone, useToday } from '../../api/hooks';
import type { Dashboard, FollowUp } from '../../api/types';
import { EmptyState } from '../../components/EmptyState';
import { TypeIcon } from '../../components/Timeline';
import { dueLabel } from '../../lib/format';

export function FollowUps({ followUps }: { followUps: Dashboard['follow_ups'] }) {
  const today = useToday();
  const markDone = useMarkDone();
  const rows: FollowUp[] = [...followUps.overdue, ...followUps.upcoming];
  return (
    <section className="panel col-span-7" aria-label="Follow-ups">
      <div className="panel-head">
        <h2 className="panel-title">Follow-ups</h2>
        <span className="panel-sub" data-testid="follow-up-counts">
          {followUps.overdue_count} overdue · {followUps.upcoming_count} in the next 7 days
        </span>
      </div>
      {rows.length === 0 ? (
        <EmptyState title="Nothing to follow up.">
          Add a follow-up date when you log an activity, and it shows here.
        </EmptyState>
      ) : (
        <table className="data-table">
          <thead>
            <tr>
              <th style={{ width: 36 }}>
                <span className="sr-only">Done</span>
              </th>
              <th>Follow-up</th>
              <th>Contact</th>
              <th>Deal</th>
              <th className="r">Due</th>
            </tr>
          </thead>
          <tbody className="[&_tr]:cursor-default">
            {rows.map((a) => {
              const due = dueLabel(a.follow_up_date!, today);
              return (
                <tr key={a.id} data-overdue={due.overdue || undefined}>
                  <td>
                    <input
                      type="checkbox"
                      className="check"
                      aria-label={`Mark done: ${a.description}`}
                      onChange={() =>
                        markDone.mutate(
                          { id: a.id, done: true },
                          { onSuccess: () => toast.success('Follow-up done'), onError: (e) => toast.error(e.message) },
                        )
                      }
                    />
                  </td>
                  <td>
                    <span className="flex items-center gap-2.5">
                      <TypeIcon kind={a.kind} />
                      {a.description}
                    </span>
                  </td>
                  <td className="whitespace-nowrap">
                    {a.contact_id && (
                      <Link to={`/contacts/${a.contact_id}`} className="hover:underline">
                        {a.contact_name}
                      </Link>
                    )}
                  </td>
                  <td className="whitespace-nowrap">
                    {a.deal_id && (
                      <Link to={`/deals/${a.deal_id}`} className="hover:underline">
                        {a.deal_name}
                      </Link>
                    )}
                  </td>
                  <td className={`r num whitespace-nowrap ${due.overdue ? 'font-semibold text-raspberry-deep' : ''}`}>
                    {due.text}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
    </section>
  );
}
