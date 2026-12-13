import { Area, AreaChart, CartesianGrid, LabelList, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { Dashboard } from '../../api/types';
import { compactMoney, money, plural } from '../../lib/format';
import { ChartFrame, FigureTable, Legend, monthLong, monthName } from './ChartFrame';

// The chart sits on the Midnight band, so its colours are the band's in both modes.
const LINE = 'var(--color-sea-green-light)';
const BAND = 'var(--color-band)';
const WHITE = 'var(--color-on-band)';
const AXIS_TEXT = { fill: 'var(--color-on-band-axis)', fontSize: 11, fontFamily: 'JetBrains Mono' };

/** Revenue won each month: a light Sea Green line over the one gradient on the page. */
export function RevenueChart({ monthly }: { monthly: Dashboard['monthly'] }) {
  const peak = monthly.reduce((best, m, i) => (m.won_value > monthly[best].won_value ? i : best), 0);
  const last = monthly.length - 1;
  // Keep the "to date" label off the dashed line: above the point if the line climbs into it.
  const rising = last > 0 && monthly[last].won_value > monthly[last - 1].won_value;
  const data = monthly.map((m, i) => ({
    ...m,
    label: monthName(m.month),
    done: i < last ? m.won_value : null, // the finished months: solid
    toDate: i >= last - 1 ? m.won_value : null, // this month so far: dashed
  }));
  return (
    <ChartFrame
      onBand
      title="Revenue won, last 12 months"
      legend={<Legend onBand items={[{ label: 'Revenue won (USD)', color: LINE }]} />}
      chart={
        <div
          className="h-[300px]"
          role="img"
          aria-label={`Revenue won by month. Peak ${monthLong(monthly[peak].month)}, ${money(monthly[peak].won_value)}.`}
        >
          <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 800, height: 300 }}>
            <AreaChart data={data} margin={{ top: 22, right: 24, bottom: 0, left: 4 }}>
              <defs>
                <linearGradient id="revenue-fill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="var(--color-sea-green)" stopOpacity={0.35} />
                  <stop offset="100%" stopColor="var(--color-sea-green)" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid vertical={false} stroke="var(--color-on-band-line)" />
              <XAxis dataKey="label" tickLine={false} axisLine={false} tick={AXIS_TEXT} dy={6} />
              <YAxis
                tickLine={false}
                axisLine={false}
                width={52}
                tickFormatter={(v: number) => compactMoney(v)}
                tick={AXIS_TEXT}
              />
              <Tooltip
                cursor={{ stroke: 'var(--color-on-band-cursor)' }}
                content={({ active, payload }) => {
                  const m = payload?.[0]?.payload as (typeof data)[number] | undefined;
                  if (!active || !m) return null;
                  return (
                    <div className="tooltip">
                      {monthLong(m.month)}
                      {m.to_date && ' (to date)'}
                      <br />
                      <b>{money(m.won_value)} USD</b> · {plural(m.won_count, 'deal')}
                    </div>
                  );
                }}
              />
              <Area
                type="linear"
                dataKey="won_value"
                stroke="none"
                fill="url(#revenue-fill)"
                isAnimationActive={false}
                activeDot={false}
              />
              <Line
                type="linear"
                dataKey="done"
                stroke={LINE}
                strokeWidth={2}
                dot={false}
                activeDot={{ r: 5, fill: LINE, stroke: BAND, strokeWidth: 2 }}
                isAnimationActive={false}
                connectNulls={false}
              >
                <LabelList
                  dataKey="done"
                  content={({ x, y, index }) =>
                    index === peak && peak !== last ? (
                      <g>
                        <circle cx={Number(x)} cy={Number(y)} r={4.5} fill={LINE} stroke={BAND} strokeWidth={2} />
                        <text
                          x={Number(x)}
                          y={Number(y) - 11}
                          textAnchor="middle"
                          fill={WHITE}
                          fontSize={11}
                          fontWeight={600}
                          fontFamily="JetBrains Mono"
                        >
                          {compactMoney(monthly[peak].won_value)}
                        </text>
                      </g>
                    ) : null
                  }
                />
              </Line>
              <Line
                type="linear"
                dataKey="toDate"
                stroke={LINE}
                strokeWidth={2}
                strokeDasharray="5 5"
                dot={false}
                activeDot={{ r: 5, fill: LINE, stroke: BAND, strokeWidth: 2 }}
                isAnimationActive={false}
              >
                <LabelList
                  dataKey="toDate"
                  content={({ x, y, index }) =>
                    index === last ? (
                      <g>
                        <circle cx={Number(x)} cy={Number(y)} r={4.5} fill={WHITE} stroke={LINE} strokeWidth={2} />
                        <text
                          x={Number(x) - 8}
                          y={Number(y) + (rising ? -10 : 20)}
                          textAnchor="end"
                          fill="var(--color-on-band-label)"
                          fontSize={11}
                          fontFamily="JetBrains Mono"
                        >
                          to date
                        </text>
                      </g>
                    ) : null
                  }
                />
              </Line>
            </AreaChart>
          </ResponsiveContainer>
        </div>
      }
      table={
        <FigureTable
          onBand
          head={['Month', 'Revenue won (USD)', 'Deals won']}
          rows={monthly.map((m) => [
            `${monthLong(m.month)}${m.to_date ? ' (to date)' : ''}`,
            money(m.won_value),
            m.won_count,
          ])}
        />
      }
    />
  );
}
