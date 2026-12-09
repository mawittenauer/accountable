import { Link } from 'react-router';
import type { Dashboard } from '../../api/types';
import { compactMoney, money, plural } from '../../lib/format';
import { STAGE_COLOR, STAGE_LABEL } from '../../lib/stages';
import { ChartFrame, FigureTable } from './ChartFrame';

export function OpenByStage({ stages, expected }: { stages: Dashboard['open_by_stage']; expected: number }) {
  const max = Math.max(1, ...stages.map((s) => s.value));
  return (
    <ChartFrame
      title="Open by stage"
      sub="USD"
      className="panel col-span-3"
      chart={
        <Link to="/pipeline" className="block rounded-lg" aria-label="Open by stage. Open the pipeline">
          <ul className="m-0 flex list-none flex-col gap-2.5 p-0">
            {stages.map((s) => (
              <li
                key={s.stage}
                className="grid grid-cols-[96px_1fr_62px] items-center gap-2.5 text-[13px]"
                title={`${plural(s.count, 'deal')} · ${money(s.value)} USD`}
              >
                <span className="flex items-center gap-[7px] font-semibold">
                  <span className="dot" style={{ background: STAGE_COLOR[s.stage] }} aria-hidden />
                  {STAGE_LABEL[s.stage]}
                </span>
                <span className="h-2 rounded bg-ink/6" aria-hidden>
                  <span
                    className="block h-full rounded"
                    style={{ width: `${(s.value / max) * 100}%`, background: STAGE_COLOR[s.stage] }}
                  />
                </span>
                <span className="num text-right text-[12px] font-semibold">{compactMoney(s.value)}</span>
              </li>
            ))}
          </ul>
          <p className="mt-4 flex justify-between text-[13px]">
            <span className="muted">Expected</span>
            <span className="num text-[12px] font-semibold">{compactMoney(expected)}</span>
          </p>
        </Link>
      }
      table={
        <FigureTable
          head={['Stage', 'Deals', 'Value (USD)', 'Expected (USD)']}
          rows={[
            ...stages.map((s) => [STAGE_LABEL[s.stage], s.count, money(s.value), money(s.expected)]),
            [
              'All open',
              stages.reduce((n, s) => n + s.count, 0),
              money(stages.reduce((n, s) => n + s.value, 0)),
              money(expected),
            ],
          ]}
        />
      }
    />
  );
}
