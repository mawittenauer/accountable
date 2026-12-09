import { Plus } from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router';
import { useContact, useToday } from '../../api/hooks';
import { StatusBadge } from '../../components/Badge';
import { DetailList, Panel, RecordActions } from '../../components/Details';
import { TopBar } from '../../components/layout/TopBar';
import { useDialogs } from '../../components/RecordDialog';
import { Timeline } from '../../components/Timeline';
import { NotFound } from '../NotFound';
import { DealRows } from '../organizations/Detail';

export function ContactDetail() {
  const id = Number(useParams().id);
  const { data: contact, isLoading, isError } = useContact(id);
  const dialogs = useDialogs();
  const navigate = useNavigate();
  const today = useToday();
  if (isError) return <NotFound what="contact" />;
  if (isLoading || !contact) return <p className="muted">Loading…</p>;
  const activityDefaults = { contact_id: contact.id, contact_name: contact.name };
  return (
    <>
      <TopBar
        crumb={
          <Link to="/contacts" className="hover:underline">
            Contacts
          </Link>
        }
        title={
          <span className="flex items-center gap-3">
            {contact.name} <StatusBadge status={contact.status} />
          </span>
        }
        activityDefaults={activityDefaults}
        actions={
          <RecordActions
            noun="contact"
            onEdit={() => dialogs.open({ kind: 'contacts', record: contact })}
            onDelete={() =>
              dialogs.confirmDelete({ kind: 'contacts', id: contact.id, onDeleted: () => navigate('/contacts') })
            }
          />
        }
      />
      <div className="grid grid-cols-12 gap-4">
        <div className="col-span-5 flex flex-col gap-4">
          <Panel title="Details">
            <DetailList
              items={[
                [
                  'Organization',
                  contact.organization_id && (
                    <Link className="link" to={`/organizations/${contact.organization_id}`}>
                      {contact.organization_name}
                    </Link>
                  ),
                ],
                ['Job title', contact.job_title],
                [
                  'Email',
                  contact.email && (
                    <a className="link font-normal" href={`mailto:${contact.email}`}>
                      {contact.email}
                    </a>
                  ),
                ],
                ['Phone', contact.phone && <span className="num">{contact.phone}</span>],
                ['Status', <StatusBadge key="s" status={contact.status} />],
              ]}
            />
          </Panel>
          <Panel
            title="Deals"
            sub={contact.deals.length}
            action={
              <button
                type="button"
                className="icon-btn"
                aria-label="Add deal"
                onClick={() =>
                  dialogs.open({
                    kind: 'deals',
                    defaults: {
                      contact_id: contact.id,
                      contact_name: contact.name,
                      organization_id: contact.organization_id ?? undefined,
                      organization_name: contact.organization_name ?? undefined,
                    },
                  })
                }
              >
                <Plus size={16} />
              </button>
            }
          >
            <DealRows deals={contact.deals} today={today} />
          </Panel>
        </div>
        <Panel title="Timeline" className="col-span-7">
          <Timeline kind="contacts" id={contact.id} />
        </Panel>
      </div>
    </>
  );
}
