import {
  Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Legend, Line, LineChart, Pie, PieChart, ReferenceLine,
  ResponsiveContainer, Tooltip, XAxis, YAxis, type TooltipProps,
} from 'recharts';
import { cn, money } from '@/lib/utils';

export const SERIES_COLORS = ['#0284C7', '#0D9488', '#EA580C', '#7C3AED', '#DB2777', '#16A34A', '#D97706'];
export const MY_COLOR = '#4F46E5';

export interface SeriesDef {
  key: string;
  name: string;
  color: string;
  dashed?: boolean;
  width?: number;
}

function ChartTooltip({ active, payload, label, valueFormat, labelFormat }: TooltipProps<number, string> & {
  valueFormat?: (v: number) => string; labelFormat?: (l: string) => string;
}) {
  if (!active || !payload?.length) return null;
  return (
    <div className="chart-tooltip">
      <div className="chart-tooltip__title">{labelFormat ? labelFormat(String(label)) : label}</div>
      {payload.map((p) => (
        <div key={String(p.dataKey)} className="chart-tooltip__row">
          <span>
            <span className="chart-tooltip__dot" style={{ background: p.color }} />
            {p.name}
          </span>
          <b>{valueFormat ? valueFormat(Number(p.value)) : p.value}</b>
        </div>
      ))}
    </div>
  );
}

const shortDate = (iso: string) => new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

export function PriceLineChart({ data, series, height = 300, xKey = 'date', target, currency = 'USD', isDate = true }: {
  data: Record<string, unknown>[]; series: SeriesDef[]; height?: number; xKey?: string; target?: number; currency?: string; isDate?: boolean;
}) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <LineChart data={data} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
        <CartesianGrid stroke="#EEF2F7" vertical={false} />
        <XAxis dataKey={xKey} tickFormatter={isDate ? shortDate : undefined} tickLine={false} axisLine={false} minTickGap={24} />
        <YAxis tickFormatter={(v) => `$${v}`} tickLine={false} axisLine={false} width={56} domain={['auto', 'auto']} />
        <Tooltip content={<ChartTooltip valueFormat={(v) => money(v, currency)} labelFormat={isDate ? (l) => new Date(l).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }) : undefined} />} />
        <Legend iconType="circle" iconSize={8} wrapperStyle={{ paddingTop: 8 }} />
        {target !== undefined && <ReferenceLine y={target} stroke="#7C3AED" strokeDasharray="4 4" label={{ value: 'Target', position: 'insideTopRight', fill: '#7C3AED', fontSize: 11 }} />}
        {series.map((s) => (
          <Line
            key={s.key}
            type="stepAfter"
            dataKey={s.key}
            name={s.name}
            stroke={s.color}
            strokeWidth={s.width ?? 2}
            strokeDasharray={s.dashed ? '5 4' : undefined}
            dot={false}
            activeDot={{ r: 4 }}
            connectNulls={false}
          />
        ))}
      </LineChart>
    </ResponsiveContainer>
  );
}

export function TrendAreaChart({ data, series, height = 280, xKey = 'date', valuePrefix = '$', isDate = true }: {
  data: Record<string, unknown>[]; series: SeriesDef[]; height?: number; xKey?: string; valuePrefix?: string; isDate?: boolean;
}) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <AreaChart data={data} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
        <defs>
          {series.map((s) => (
            <linearGradient key={s.key} id={`g-${s.key}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={s.color} stopOpacity={0.22} />
              <stop offset="100%" stopColor={s.color} stopOpacity={0} />
            </linearGradient>
          ))}
        </defs>
        <CartesianGrid stroke="#EEF2F7" vertical={false} />
        <XAxis dataKey={xKey} tickFormatter={isDate ? shortDate : undefined} tickLine={false} axisLine={false} minTickGap={24} />
        <YAxis tickFormatter={(v) => `${valuePrefix}${Number(v).toLocaleString()}`} tickLine={false} axisLine={false} width={60} domain={['auto', 'auto']} />
        <Tooltip content={<ChartTooltip valueFormat={(v) => `${valuePrefix}${v.toLocaleString()}`} labelFormat={isDate ? shortDate : undefined} />} />
        <Legend iconType="circle" iconSize={8} wrapperStyle={{ paddingTop: 8 }} />
        {series.map((s) => (
          <Area key={s.key} type="monotone" dataKey={s.key} name={s.name} stroke={s.color} strokeWidth={2} fill={`url(#g-${s.key})`} strokeDasharray={s.dashed ? '5 4' : undefined} />
        ))}
      </AreaChart>
    </ResponsiveContainer>
  );
}

export function SimpleBarChart({ data, xKey, bars, height = 260, stacked, horizontal, valueFormat }: {
  data: Record<string, unknown>[]; xKey: string; bars: SeriesDef[]; height?: number; stacked?: boolean; horizontal?: boolean; valueFormat?: (v: number) => string;
}) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} layout={horizontal ? 'vertical' : 'horizontal'} margin={{ top: 8, right: 12, left: horizontal ? 24 : 0, bottom: 0 }}>
        <CartesianGrid stroke="#EEF2F7" vertical={!!horizontal} horizontal={!horizontal} />
        {horizontal ? (
          <>
            <XAxis type="number" tickLine={false} axisLine={false} tickFormatter={valueFormat} />
            <YAxis type="category" dataKey={xKey} tickLine={false} axisLine={false} width={110} />
          </>
        ) : (
          <>
            <XAxis dataKey={xKey} tickLine={false} axisLine={false} />
            <YAxis tickLine={false} axisLine={false} width={50} tickFormatter={valueFormat} />
          </>
        )}
        <Tooltip cursor={{ fill: '#F1F5F9' }} content={<ChartTooltip valueFormat={valueFormat} />} />
        {bars.length > 1 && <Legend iconType="circle" iconSize={8} wrapperStyle={{ paddingTop: 8 }} />}
        {bars.map((b) => (
          <Bar key={b.key} dataKey={b.key} name={b.name} fill={b.color} radius={stacked ? 0 : [4, 4, 4, 4]} stackId={stacked ? 's' : undefined} maxBarSize={36} />
        ))}
      </BarChart>
    </ResponsiveContainer>
  );
}

export function DonutChart({ data, height = 220, center }: { data: { name: string; value: number; color: string }[]; height?: number; center?: { value: string; label: string } }) {
  return (
    <div className="relative">
      <ResponsiveContainer width="100%" height={height}>
        <PieChart>
          <Pie data={data} dataKey="value" nameKey="name" innerRadius="62%" outerRadius="88%" paddingAngle={2} stroke="none">
            {data.map((d) => <Cell key={d.name} fill={d.color} />)}
          </Pie>
          <Tooltip content={<ChartTooltip />} />
        </PieChart>
      </ResponsiveContainer>
      {center && (
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <span className="nums text-2xl font-bold text-slate-900">{center.value}</span>
          <span className="text-xs text-slate-500">{center.label}</span>
        </div>
      )}
    </div>
  );
}

export function Legend2({ items }: { items: { name: string; value?: number | string; color: string }[] }) {
  return (
    <ul className="space-y-2">
      {items.map((i) => (
        <li key={i.name} className="flex items-center justify-between gap-3 text-sm">
          <span className="flex items-center gap-2 text-slate-600">
            <span className="h-2.5 w-2.5 rounded-full" style={{ background: i.color }} />
            {i.name}
          </span>
          {i.value !== undefined && <span className="nums font-semibold text-slate-900">{i.value}</span>}
        </li>
      ))}
    </ul>
  );
}

/** Horizontal bars comparing my price against each competitor (spec §7 Price Comparison). */
export function ComparisonBars({ items, currency = 'USD' }: {
  items: { name: string; price: number | null; isMe?: boolean; outOfStock?: boolean }[]; currency?: string;
}) {
  const valid = items.filter((i) => i.price !== null && !i.outOfStock) as { name: string; price: number; isMe?: boolean }[];
  const max = Math.max(...items.map((i) => i.price ?? 0), 1);
  const comps = valid.filter((v) => !v.isMe);
  const lowest = comps.length ? Math.min(...comps.map((c) => c.price)) : null;
  const highest = comps.length ? Math.max(...comps.map((c) => c.price)) : null;
  const sorted = [...valid].sort((a, b) => a.price - b.price);
  const me = valid.find((v) => v.isMe);
  const myRank = me ? sorted.indexOf(me) + 1 : 0;
  return (
    <div className="space-y-3">
      {items.map((i, idx) => {
        const w = i.price ? Math.max(8, (i.price / (max * 1.08)) * 100) : 0;
        const tag = i.isMe
          ? { text: `Your store: ${ordinal(myRank)} lowest of ${sorted.length}`, cls: 'bg-sky-50 text-sky-700 ring-sky-200' }
          : i.outOfStock
            ? { text: 'Out of stock', cls: 'bg-slate-100 text-slate-500 ring-slate-200' }
            : i.price === lowest
              ? { text: 'Cheapest competitor', cls: 'bg-green-50 text-green-700 ring-green-200' }
              : i.price === highest
                ? { text: 'Highest price', cls: 'bg-amber-50 text-amber-700 ring-amber-200' }
                : null;
        const color = i.isMe ? '#0284C7' : i.outOfStock ? '#CBD5E1' : i.price === lowest ? '#16A34A' : i.price === highest ? '#D97706' : SERIES_COLORS[(idx + 2) % SERIES_COLORS.length];
        return (
          <div key={i.name} className="grid grid-cols-[96px_1fr] items-center gap-3 sm:grid-cols-[120px_1fr_170px]">
            <span className={cn('truncate text-sm', i.isMe ? 'font-bold text-slate-900' : 'font-medium text-slate-700')}>{i.name}</span>
            <div className="h-7 rounded-md bg-slate-100">
              {i.price !== null ? (
                <div className="flex h-full items-center justify-end rounded-md pr-2 text-xs font-bold text-white transition-all" style={{ width: `${w}%`, background: color }}>
                  {money(i.price, currency)}
                </div>
              ) : (
                <span className="flex h-full items-center px-2 text-xs text-slate-400">Waiting for first check…</span>
              )}
            </div>
            <span className="col-span-2 sm:col-span-1">
              {tag && <span className={cn('inline-block rounded-full px-2.5 py-0.5 text-[11px] font-semibold ring-1 ring-inset', tag.cls)}>{tag.text}</span>}
            </span>
          </div>
        );
      })}
    </div>
  );
}

export function ordinal(n: number) {
  const s = ['th', 'st', 'nd', 'rd'];
  const v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]!);
}

export function Sparkline({ values, color = '#4F46E5', height = 32 }: { values: number[]; color?: string; height?: number }) {
  const data = values.map((v, i) => ({ i, v }));
  return (
    <ResponsiveContainer width="100%" height={height}>
      <LineChart data={data}>
        <Line type="monotone" dataKey="v" stroke={color} strokeWidth={1.8} dot={false} />
      </LineChart>
    </ResponsiveContainer>
  );
}
