'use client';

import { classifyPulsePressure, type Period, type PeriodAverage } from '@bp-tracker/analytics';
import { format } from 'date-fns';
import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceArea,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

export interface ChartSeries {
  key: string;
  name: string;
  color: string;
}

export interface ChartReferenceLine {
  y: number;
  label: string;
  color: string;
}

export interface ChartNormalBand {
  y1: number;
  y2: number;
  color?: string;
}

/** Worded chart axis label (Onyx standard: day-first worded dates, never slash-numeric). */
export function axisLabel(date: Date, period: Period): string {
  if (period === 'month') return format(date, 'MMM yy');
  return format(date, 'd MMM');
}

/** Row shape: an axis `name` plus one numeric (or null) value per series key. */
export type ChartRow = { name: string; tooltipTitle?: string } & Record<
  string,
  string | number | null | undefined
>;

export interface TooltipEntry {
  dataKey?: string | number;
  name?: string;
  value?: number | string | null;
  color?: string;
  payload?: ChartRow;
}

interface CustomTooltipProps {
  active?: boolean;
  label?: string;
  payload?: TooltipEntry[];
  unit: string;
}

/**
 * Derive pulse pressure (systolic - diastolic) when a tooltip displays both BP
 * series, returning an exception tag only when outside the normal 25-60 mmHg range.
 */
export function tooltipPulsePressure(
  payload?: readonly TooltipEntry[],
): { value: number; tag: 'Wide' | 'Narrow' | '' } | null {
  if (!payload) return null;
  const sys = payload.find((entry) => entry.dataKey === 'systolic')?.value;
  const dia = payload.find((entry) => entry.dataKey === 'diastolic')?.value;
  if (typeof sys !== 'number' || typeof dia !== 'number') return null;
  if (!Number.isFinite(sys) || !Number.isFinite(dia)) return null;
  const value = Math.round(sys - dia);
  const band = classifyPulsePressure(value);
  const tag = band === 'wide' ? 'Wide' : band === 'narrow' ? 'Narrow' : '';
  return { value, tag };
}

function OnyxBpTooltip({ active, label, payload, unit }: CustomTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;
  const heading = payload[0]?.payload?.tooltipTitle ?? label ?? '';
  const pulsePressure = tooltipPulsePressure(payload);
  return (
    <div className="chart-tooltip">
      <div className="chart-tooltip-title">{heading}</div>
      <dl className="chart-tooltip-rows">
        {payload.map((entry) => {
          if (entry.value === null || entry.value === undefined) return null;
          return (
            <div key={entry.name} className="chart-tooltip-row">
              <dt>
                <span className="swatch" style={{ background: entry.color }} aria-hidden />
                {entry.name}
              </dt>
              <dd className="tabular">
                {entry.value} {unit}
              </dd>
              <dd className="chart-tooltip-share" />
            </div>
          );
        })}
        {pulsePressure !== null ? (
          <div className="chart-tooltip-row">
            <dt>
              <span
                className="swatch"
                style={{
                  background: 'transparent',
                  boxShadow: 'inset 0 0 0 1.5px var(--text-faint)',
                }}
                aria-hidden
              />
              Pulse pressure
            </dt>
            <dd
              className="tabular"
              style={pulsePressure.tag ? { color: 'var(--danger)' } : undefined}
            >
              {pulsePressure.value} {unit}
            </dd>
            <dd
              className="chart-tooltip-share"
              style={pulsePressure.tag ? { color: 'var(--danger)' } : undefined}
            >
              {pulsePressure.tag}
            </dd>
          </div>
        ) : null}
      </dl>
    </div>
  );
}

export interface PulsePressureSegment {
  key: string;
  x: string;
  y1: number;
  y2: number;
  value: number;
  band: 'narrow' | 'wide';
}

/**
 * Return vertical segments connecting diastolic and systolic points whenever a
 * BP chart row has pulse pressure outside the normal 25-60 mmHg range.
 */
export function outOfRangePulsePressureSegments(
  rows: readonly ChartRow[],
  series: readonly ChartSeries[],
): PulsePressureSegment[] {
  const hasBpPair =
    series.some((s) => s.key === 'systolic') && series.some((s) => s.key === 'diastolic');
  if (!hasBpPair) return [];

  const segments: PulsePressureSegment[] = [];
  for (let i = 0; i < rows.length; i += 1) {
    const row = rows[i]!;
    const sys = row.systolic;
    const dia = row.diastolic;
    if (typeof sys !== 'number' || typeof dia !== 'number') continue;
    if (!Number.isFinite(sys) || !Number.isFinite(dia)) continue;
    const value = Math.round(sys - dia);
    const band = classifyPulsePressure(value);
    if (band === 'normal') continue;
    segments.push({
      key: `pp-${i}-${row.name}`,
      x: row.name,
      y1: dia,
      y2: sys,
      value,
      band,
    });
  }
  return segments;
}

/** Generic Onyx-themed Recharts 3 line chart with 15px small axis text and opaque tooltip. */
export function LineChartBase({
  rows,
  series,
  unit,
  height = 300,
  referenceLines,
  normalBand,
}: {
  rows: ChartRow[];
  series: ChartSeries[];
  unit: string;
  height?: number;
  referenceLines?: ChartReferenceLine[];
  normalBand?: ChartNormalBand;
}) {
  if (rows.length <= 1) {
    const only = rows[0];
    const hasBpPair =
      series.some((s) => s.key === 'systolic') && series.some((s) => s.key === 'diastolic');
    const singlePp =
      only &&
      hasBpPair &&
      typeof only.systolic === 'number' &&
      typeof only.diastolic === 'number' &&
      Number.isFinite(only.systolic) &&
      Number.isFinite(only.diastolic)
        ? Math.round(only.systolic - only.diastolic)
        : null;
    const summaryParts = only
      ? [
          ...series.map((s) => `${s.name} ${only[s.key] ?? '-'} ${unit}`),
          ...(singlePp !== null ? [`Pulse pressure ${singlePp} ${unit}`] : []),
        ]
      : [];
    return (
      <p className="chart-empty" style={{ height }}>
        {only
          ? `${only.tooltipTitle ?? only.name}: ${summaryParts.join(' · ')}`
          : 'Not enough data points to draw a chart yet.'}
      </p>
    );
  }

  // Ensure Y-axis domain always accommodates both data values and clinical reference lines.
  let minVal = Infinity;
  let maxVal = -Infinity;
  for (const row of rows) {
    for (const s of series) {
      const v = row[s.key];
      if (typeof v === 'number' && Number.isFinite(v)) {
        if (v < minVal) minVal = v;
        if (v > maxVal) maxVal = v;
      }
    }
  }
  if (referenceLines) {
    for (const ref of referenceLines) {
      if (ref.y < minVal) minVal = ref.y;
      if (ref.y > maxVal) maxVal = ref.y;
    }
  }
  const yDomain: [number, number] | ['auto', 'auto'] =
    Number.isFinite(minVal) && Number.isFinite(maxVal)
      ? [Math.floor(minVal - 6), Math.ceil(maxVal + 10)]
      : ['auto', 'auto'];

  const outOfRangeSegments = outOfRangePulsePressureSegments(rows, series);

  return (
    <div className="chart" style={{ width: '100%', height }}>
      <ResponsiveContainer>
        <LineChart data={rows} margin={{ top: 8, right: 16, bottom: 4, left: 0 }}>
          <CartesianGrid stroke="var(--chart-grid)" strokeDasharray="3 3" vertical={false} />
          <XAxis
            dataKey="name"
            stroke="var(--border-strong)"
            tick={{ fontSize: 15, fill: 'var(--text-faint)' }}
            tickMargin={8}
            minTickGap={24}
          />
          <YAxis
            stroke="var(--border-strong)"
            tick={{ fontSize: 15, fill: 'var(--text-faint)' }}
            domain={yDomain}
            width={48}
          />
          <Tooltip
            content={<OnyxBpTooltip unit={unit} />}
            cursor={{ stroke: 'var(--border-strong)' }}
          />
          {normalBand ? (
            <ReferenceArea
              y1={normalBand.y1}
              y2={normalBand.y2}
              fill={normalBand.color ?? 'var(--accent)'}
              fillOpacity={0.07}
              strokeOpacity={0}
            />
          ) : null}
          {referenceLines?.map((ref) => (
            <ReferenceLine
              key={`${ref.y}-${ref.label}`}
              y={ref.y}
              stroke={ref.color}
              strokeDasharray="4 4"
              strokeOpacity={0.75}
              label={{
                value: ref.label,
                position: 'insideBottomRight',
                fill: ref.color,
                fontSize: 12,
                fontWeight: 600,
              }}
            />
          ))}
          {outOfRangeSegments.map((seg) => (
            <ReferenceLine
              key={seg.key}
              segment={[
                { x: seg.x, y: seg.y1 },
                { x: seg.x, y: seg.y2 },
              ]}
              stroke="var(--danger)"
              strokeWidth={2}
              strokeOpacity={0.9}
              ifOverflow="extendDomain"
            />
          ))}
          {series.map((s) => (
            <Line
              key={s.key}
              type="monotone"
              dataKey={s.key}
              name={s.name}
              stroke={s.color}
              strokeWidth={2.5}
              dot={{ r: 3, strokeWidth: 0, fill: s.color }}
              activeDot={{ r: 6, strokeWidth: 2, stroke: 'var(--surface)' }}
              isAnimationActive={false}
              connectNulls
            />
          ))}
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

export interface TrendSeries {
  key: 'systolic' | 'diastolic' | 'pulse';
  name: string;
  color: string;
}

/** Line chart over period averages (the overall, non-comparison view). */
export function TrendLineChart({
  data,
  period,
  series,
  unit,
  height = 300,
  referenceLines,
  normalBand,
}: {
  data: PeriodAverage[];
  period: Period;
  series: TrendSeries[];
  unit: string;
  height?: number;
  referenceLines?: ChartReferenceLine[];
  normalBand?: ChartNormalBand;
}) {
  const rows: ChartRow[] = data.map((d) => ({
    name: axisLabel(d.date, period),
    tooltipTitle:
      period === 'month'
        ? format(d.date, 'MMMM yyyy')
        : period === 'week'
          ? `Week of ${format(d.date, 'd MMM yyyy')}`
          : format(d.date, 'EEE, d MMM yyyy'),
    systolic: d.systolic,
    diastolic: d.diastolic,
    pulse: d.pulse,
  }));
  return (
    <LineChartBase
      rows={rows}
      series={series}
      unit={unit}
      height={height}
      referenceLines={referenceLines}
      normalBand={normalBand}
    />
  );
}
