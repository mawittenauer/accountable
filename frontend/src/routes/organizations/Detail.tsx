import { Plus } from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router';
import { useOrganization, useToday } from '../../api/hooks';
import { LateBadge, StageLabel, StatusBadge } from '../../components/Badge';
import { DetailList, Panel, RecordActions } from '../../components/Details';
import { TopBar } from '../../components/layout/TopBar';
import { Money } from '../../components/Money';
import { useDialogs } from '../../components/RecordDialog';
import { Timeline } from '../../components/Timeline';
import { shortDate } from '../../lib/format';
import { NotFound } from '../NotFound';

export function OrganizationDetail() {
  const id = Number(useParams().id);
  const { data: org, isLoading, isError } = useOrganization(id);
  const dialogs = useDialogs();
  const navigate = useNavigate();
  const today = useToday();
  if (isError) return <NotFound what="organization" />;
  if (isLoading || !org) return <p className="muted">Loading…</p>;
  const orgDefaults = { organization_id: org.id, organization_name: org.name };
  return (
    <>
      <TopBar
        crumb={
          <Link to="/organizations" className="hover:underline">
            Organizations
          </Link>
        }
        title={org.name}
        add={{ label: 'Add deal', onClick: () => dialogs.open({ kind: 'deals', defaults: orgDefaults }) }}
        actions={
          <RecordActions
            noun="organization"
            onEdit={() => dialogs.open({ kind: 'organizations', record: org })}
            onDelete={() =>
              dialogs.confirmDelete({ kind: 'organizations', id: org.id, onDeleted: () => navigate('/organizations') })
            }
          />
        }
      />
      <div className="grid grid-cols-12 gap-4">
        <div className="col-span-5 flex flex-col gap-4">
          <Panel title="Details">
            <DetailList
              items={[
                ['Industry', org.industry],
                [
                  'Website',
                  org.website && (
                    <a
                      className="link font-normal"
                      href={org.website.startsWith('http') ? org.website : `https://${org.website}`}
                      target="_blank"
                      rel="noreferrer"
                    >
                      {org.website}
                    </a>
                  ),
                ],
                ['Notes', org.notes && <span className="whitespace-pre-wrap">{org.notes}</span>],
              ]}
            />
          </Panel>
          <Panel
            title="Contacts"
            sub={org.contacts.length}
            action={
              <button
                type="button"
                className="icon-btn"
                aria-label="Add contact"
                onClick={() => dialogs.open({ kind: 'contacts', defaults: orgDefaults })}
              >
                <Plus size={16} />
              </button>
            }
          >
            {org.contacts.length === 0 ? (
              <p className="muted text-[13px]">No contacts yet.</p>
            ) : (
              <ul className="flex flex-col">
                {org.contacts.map((c) => (
                  <li
                    key={c.id}
                    className="flex items-center justify-between gap-2 py-2"
                    style={{ boxShadow: '0 -1px 0 var(--color-line)' }}
                  >
                    <span className="min-w-0">
                      <Link to={`/contacts/${c.id}`} className="font-semibold hover:underline">
                        {c.name}
                      </Link>
                      {c.job_title && <span className="muted text-[12.5px]"> · {c.job_title}</span>}
                    </span>
                    <StatusBadge status={c.status} />
                  </li>
                ))}
              </ul>
            )}
          </Panel>
          <Panel title="Deals" sub={org.deals.length}>
            <DealRows deals={org.deals} today={today} />
          </Panel>
        </div>
        <Panel title="Timeline" sub="Its contacts and deals" className="col-span-7">
          <Timeline kind="organizations" id={org.id} />
        </Panel>
      </div>
    </>
  );
}

export function DealRows({ deals, today }: { deals: import('../../api/types').Deal[]; today: string }) {
  if (deals.length === 0) return <p className="muted text-[13px]">No deals yet.</p>;
  return (
    <ul className="flex flex-col">
      {deals.map((d) => (
        <li
          key={d.id}
          className="grid grid-cols-[1fr_auto] gap-x-3 py-2"
          style={{ boxShadow: '0 -1px 0 var(--color-line)' }}
        >
          <span className="flex min-w-0 items-center gap-2">
            <Link to={`/deals/${d.id}`} className="truncate font-semibold hover:underline">
              {d.name}
            </Link>
            {d.is_late && <LateBadge />}
          </span>
          <Money value={d.value} className="text-right font-semibold" />
          <span className="text-[12.5px]">
            <StageLabel stage={d.stage} />
          </span>
          <span className={`num text-right text-[12px] ${d.is_late ? 'font-semibold text-raspberry-deep' : 'muted'}`}>
            {shortDate(d.close_date, today)}
          </span>
        </li>
      ))}
    </ul>
  );
}
