import { Link, useNavigate, useParams } from 'react-router';
import { useDeal, useToday } from '../../api/hooks';
import { LateBadge, StageLabel } from '../../components/Badge';
import { DetailList, Panel, RecordActions } from '../../components/Details';
import { TopBar } from '../../components/layout/TopBar';
import { Money } from '../../components/Money';
import { useDialogs } from '../../components/RecordDialog';
import { Timeline } from '../../components/Timeline';
import { longDate } from '../../lib/format';
import { isOpen } from '../../lib/stages';
import { NotFound } from '../NotFound';

export function DealDetail() {
  const id = Number(useParams().id);
  const { data: deal, isLoading, isError } = useDeal(id);
  const dialogs = useDialogs();
  const navigate = useNavigate();
  useToday();
  if (isError) return <NotFound what="deal" />;
  if (isLoading || !deal) return <p className="muted">Loading…</p>;
  return (
    <>
      <TopBar
        crumb={
          <Link to="/deals" className="hover:underline">
            Deals
          </Link>
        }
        title={
          <span className="flex items-center gap-3">
            {deal.name} {deal.is_late && <LateBadge />}
          </span>
        }
        activityDefaults={{ deal_id: deal.id, deal_name: deal.name }}
        actions={
          <RecordActions
            noun="deal"
            onEdit={() => dialogs.open({ kind: 'deals', record: deal })}
            onDelete={() => dialogs.confirmDelete({ kind: 'deals', id: deal.id, onDeleted: () => navigate('/deals') })}
          />
        }
      />
      <div className="grid grid-cols-12 gap-4">
        <div className="col-span-5 flex flex-col gap-4">
          <Panel title="Details">
            <DetailList
              items={[
                ['Stage', <StageLabel key="s" stage={deal.stage} />],
                ['Value', <Money key="v" value={deal.value} usd className="font-semibold" />],
                [
                  'Probability',
                  <span key="p" className="num">
                    {deal.probability}%
                  </span>,
                ],
                ...(isOpen(deal.stage)
                  ? [['Expected revenue', <Money key="e" value={deal.expected} usd />] as [string, React.ReactNode]]
                  : []),
                [
                  isOpen(deal.stage) ? 'Expected close' : 'Closed on',
                  deal.close_date && (
                    <span className={deal.is_late ? 'font-semibold text-raspberry-deep' : ''}>
                      {longDate(deal.close_date)}
                      {deal.is_late && ' · late'}
                    </span>
                  ),
                ],
                [
                  'Organization',
                  deal.organization_id && (
                    <Link className="link" to={`/organizations/${deal.organization_id}`}>
                      {deal.organization_name}
                    </Link>
                  ),
                ],
                [
                  'Main contact',
                  deal.contact_id && (
                    <Link className="link" to={`/contacts/${deal.contact_id}`}>
                      {deal.contact_name}
                    </Link>
                  ),
                ],
              ]}
            />
          </Panel>
        </div>
        <Panel title="Timeline" className="col-span-7">
          <Timeline kind="deals" id={deal.id} />
        </Panel>
      </div>
    </>
  );
}
