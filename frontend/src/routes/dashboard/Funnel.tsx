import * as Tooltip from '@radix-ui/react-tooltip';
import type { Dashboard } from '../../api/types';
import { compactMoney, money, percent, plural } from '../../lib/format';
import { STAGE_COLOR, STAGE_LABEL } from '../../lib/stages';
import { ChartFrame, FigureTable } from './ChartFrame';

const ROW = 46;
const GAP = 3;
const WIDTH = 280;

/** A true funnel of stacked trapezoids; each one's width is the value that reached the stage (concern 2). */
export function Funnel({ funnel }: { funnel: Dashboard['funnel'] }) {
  const top = funnel[0]?.value || 1;
  const widths = funnel.map((f) => Math.max(0.12, f.value / top) * WIDTH);
  return (
    <ChartFrame
      title="Pipeline funnel"
      sub="Deals created in the last 12 months"
      className="panel col-span-4"
      chart={
        <ol
          className="m-0 grid list-none grid-cols-[minmax(80px,auto)_1fr_auto] items-center gap-x-3 p-0"
          aria-label="Value that reached each stage"
        >
          {funnel.map((f, i) => {
            const w = widths[i];
            const next = widths[i + 1] ?? w * 0.92;
            const inset = (WIDTH - w) / 2;
            const insetNext = (WIDTH - next) / 2;
            return (
              <li key={f.stage} className="contents">
                <div
                  className="text-[13px]"
                  style={{ height: ROW + GAP, display: 'flex', flexDirection: 'column', justifyContent: 'center' }}
                >
                  <span className="font-semibold">{STAGE_LABEL[f.stage]}</span>
                  <span className="num muted text-[12px]">{plural(f.count, 'deal')}</span>
                </div>
                <Tooltip.Root>
                  <Tooltip.Trigger asChild>
                    <svg
                      viewBox={`0 0 ${WIDTH} ${ROW}`}
                      className="block h-[46px] w-full"
                      preserveAspectRatio="none"
                      tabIndex={0}
                      aria-label={`${STAGE_LABEL[f.stage]}: ${money(f.value)}`}
                    >
                      <polygon
                        points={`${inset},0 ${WIDTH - inset},0 ${WIDTH - insetNext},${ROW} ${insetNext},${ROW}`}
                        fill={STAGE_COLOR[f.stage]}
                      />
                    </svg>
                  </Tooltip.Trigger>
                  <Tooltip.Portal>
                    <Tooltip.Content className="tooltip" sideOffset={4}>
                      {STAGE_LABEL[f.stage]}: <b>{money(f.value)} USD</b>
                      <br />
                      {plural(f.count, 'deal')} · {percent(f.share)} of New
                    </Tooltip.Content>
                  </Tooltip.Portal>
                </Tooltip.Root>
                <div className="num text-right">
                  <div className="text-[12.5px] font-semibold">{compactMoney(f.value)}</div>
                  <div className="muted text-[11.5px]">{percent(f.share)}</div>
                </div>
              </li>
            );
          })}
        </ol>
      }
      table={
        <FigureTable
          head={['Stage', 'Deals', 'Value (USD)', 'Share of New']}
          rows={funnel.map((f) => [STAGE_LABEL[f.stage], f.count, money(f.value), percent(f.share)])}
        />
      }
    />
  );
}
