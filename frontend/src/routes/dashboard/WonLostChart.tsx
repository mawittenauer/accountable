import { Bar, BarChart, CartesianGrid, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { Dashboard } from '../../api/types';
import { money, plural } from '../../lib/format';
import { STAGE_COLOR } from '../../lib/stages';
import { ChartFrame, FigureTable, Legend, monthLong, monthName } from './ChartFrame';

const AXIS_TEXT = { fill: 'var(--color-ink-muted)', fontSize: 11, fontFamily: 'JetBrains Mono' };

/** Deals won each month above the line, deals lost below it: one shared baseline, one axis of deal counts. */
export function WonLostChart({ monthly }: { monthly: Dashboard['monthly'] }) {
  const data = monthly.map((m) => ({ ...m, label: monthName(m.month)[0], won: m.won_count, lost: -m.lost_count }));
  const max = Math.max(2, ...monthly.map((m) => Math.max(m.won_count, m.lost_count)));
  const top = Math.ceil(max / 2) * 2;
  return (
    <ChartFrame
      title="Deals won and lost"
      className="panel col-span-5"
      legend={
        <Legend
          items={[
            { label: 'Won', color: STAGE_COLOR.won },
            { label: 'Lost', color: STAGE_COLOR.lost },
          ]}
        />
      }
      chart={
        <div className="h-[250px]" role="img" aria-label="Deals won and lost by month, last 12 months">
          <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 500, height: 250 }}>
            <BarChart
              data={data}
              stackOffset="sign"
              barCategoryGap="35%"
              maxBarSize={18}
              margin={{ top: 8, right: 4, bottom: 0, left: -20 }}
            >
              <CartesianGrid vertical={false} stroke="var(--color-line)" />
              <XAxis dataKey="label" tickLine={false} axisLine={false} tick={AXIS_TEXT} dy={6} />
              <YAxis
                domain={[-top, top]}
                allowDecimals={false}
                tickLine={false}
                axisLine={false}
                tickFormatter={(v: number) => String(Math.abs(v))}
                tick={AXIS_TEXT}
              />
              <ReferenceLine y={0} stroke="var(--color-chart-baseline)" />
              <Tooltip
                cursor={{ fill: 'var(--color-chart-cursor)' }}
                content={({ active, payload }) => {
                  const m = payload?.[0]?.payload as (typeof data)[number] | undefined;
                  if (!active || !m) return null;
                  return (
                    <div className="tooltip">
                      {monthLong(m.month)}
                      <br />
                      Won <b>{m.won_count}</b> ({money(m.won_value)} USD)
                      <br />
                      Lost <b>{m.lost_count}</b>
                    </div>
                  );
                }}
              />
              <Bar
                dataKey="won"
                name="Won"
                stackId="a"
                fill={STAGE_COLOR.won}
                radius={[4, 4, 0, 0]}
                isAnimationActive={false}
              />
              <Bar
                dataKey="lost"
                name="Lost"
                stackId="a"
                fill={STAGE_COLOR.lost}
                radius={[0, 0, 4, 4]}
                isAnimationActive={false}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      }
      table={
        <FigureTable
          head={['Month', 'Won', 'Lost']}
          rows={monthly.map((m) => [monthLong(m.month), plural(m.won_count, 'deal'), plural(m.lost_count, 'deal')])}
        />
      }
    />
  );
}
