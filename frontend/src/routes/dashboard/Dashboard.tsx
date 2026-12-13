import { useDashboard } from '../../api/hooks';
import { EmptyState } from '../../components/EmptyState';
import { TopBar } from '../../components/layout/TopBar';
import { Money } from '../../components/Money';
import { useDialogs } from '../../components/RecordDialog';
import { fullDate, plural } from '../../lib/format';
import { FollowUps } from './FollowUps';
import { Funnel } from './Funnel';
import { OpenByStage } from './OpenByStage';
import { RecentActivity } from './RecentActivity';
import { RevenueChart } from './RevenueChart';
import { WonLostChart } from './WonLostChart';

export function greeting(hour: number): string {
  if (hour < 12) return 'Good morning.';
  if (hour < 18) return 'Good afternoon.';
  return 'Good evening.';
}

export function Dashboard() {
  const { data, isLoading, isError, error } = useDashboard();
  const dialogs = useDialogs();
  const top = <TopBar title="Dashboard" add={{ label: 'Add deal', onClick: () => dialogs.open({ kind: 'deals' }) }} />;
  if (isError)
    return (
      <>
        {top}
        <EmptyState title="Couldn’t load the dashboard.">{(error as Error).message}</EmptyState>
      </>
    );
  if (isLoading || !data) return top;
  const p = data.pipeline;
  const rate = data.win_rate.rate;
  return (
    <>
      {top}
      <section aria-label="Summary" className="band mb-4 grid grid-cols-[300px_1fr] gap-7">
        <div className="flex flex-col gap-4 [&>div+div]:pt-4 [&>div+div]:shadow-[0_-1px_0_var(--color-on-band-line)]">
          <div>
            <p className="mb-1 font-serif text-[26px] leading-tight text-on-band">{greeting(new Date().getHours())}</p>
            <p className="d">{fullDate(data.today)}</p>
          </div>
          <div data-testid="figure-open">
            <div className="k">Open pipeline</div>
            <div className="v">
              <Money value={p.open_value} />
              <small>USD</small>
            </div>
            <div className="d">
              {plural(p.open_count, 'open deal')} · <span className="alert">{p.late_count} late</span>
            </div>
          </div>
          <div data-testid="figure-expected">
            <div className="k">Expected revenue</div>
            <div className="v">
              <Money value={p.expected} />
              <small>USD</small>
            </div>
            <div className="d">Value × probability, open deals</div>
          </div>
          <div className="flex gap-10">
            <div data-testid="figure-won">
              <div className="k">Won this month</div>
              <div className="v">
                <Money value={data.won_this_month.value} compact />
                <small>USD</small>
              </div>
            </div>
            <div data-testid="figure-rate">
              <div className="k">Win rate</div>
              <div className="v" title={`${data.win_rate.won} won, ${data.win_rate.lost} lost in the last 12 months`}>
                {rate === null ? '—' : `${Math.round(rate * 100)}%`}
              </div>
            </div>
          </div>
        </div>
        <RevenueChart monthly={data.monthly} />
      </section>
      <div className="mb-4 grid grid-cols-12 gap-4">
        <Funnel funnel={data.funnel} />
        <WonLostChart monthly={data.monthly} />
        <OpenByStage stages={data.open_by_stage} expected={p.expected} />
      </div>
      <div className="grid grid-cols-12 gap-4">
        <FollowUps followUps={data.follow_ups} />
        <RecentActivity recent={data.recent} />
      </div>
    </>
  );
}
