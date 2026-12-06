import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Line, LineChart, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { compactINR, inr, num } from '@/lib/utils';

/** Brand series: navy (primary), blue, green, red — CSS vars resolve in both themes. */
export const SERIES = ['var(--primary)', '#1d78c8', '#7cb53b', '#e0262d', '#c9822b', 'var(--ink-muted)'];

function ChartTooltip({ active, payload, label, money = true, labels = {} }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-xl border border-border bg-surface px-3 py-2 text-xs shadow-(--shadow-lift)">
      {label && <p className="mb-1 font-bold text-ink">{label}</p>}
      {payload.map((p) => (
        <p key={p.dataKey ?? p.name} className="flex items-center gap-2 text-ink-muted">
          <span className="h-2 w-2 rounded-full" style={{ background: p.color ?? p.payload?.fill }} />
          <span className="capitalize">{labels[p.dataKey] ?? p.name}</span>
          <b className="tabular ml-auto pl-3 text-ink">{money ? inr(p.value) : num(p.value)}</b>
        </p>
      ))}
    </div>
  );
}

/** Revenue (area) with orders overlay. data: { label, revenue, orders, prev? } */
export function RevenueArea({ data, height = 290, showPrev = true }) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <AreaChart data={data} margin={{ left: -6, right: 8, top: 10 }}>
        <defs>
          <linearGradient id="g-rev" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#1d78c8" stopOpacity={0.32} />
            <stop offset="100%" stopColor="#1d78c8" stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid vertical={false} strokeDasharray="3 3" />
        <XAxis dataKey="label" tickLine={false} axisLine={false} interval="preserveStartEnd" minTickGap={28} />
        <YAxis tickLine={false} axisLine={false} tickFormatter={compactINR} width={58} />
        <Tooltip content={<ChartTooltip labels={{ revenue: 'This period', prev: 'Previous period' }} />} cursor={{ stroke: 'var(--border)', strokeWidth: 1.5 }} />
        {showPrev && <Area type="monotone" dataKey="prev" stroke="var(--ink-muted)" strokeOpacity={0.45} strokeDasharray="4 4" strokeWidth={1.5} fill="none" animationDuration={900} />}
        <Area type="monotone" dataKey="revenue" stroke="#1d78c8" strokeWidth={2.4} fill="url(#g-rev)" animationDuration={1100} activeDot={{ r: 5, strokeWidth: 2, stroke: 'var(--surface)' }} />
      </AreaChart>
    </ResponsiveContainer>
  );
}

export function OrdersBars({ data, height = 220, dataKey = 'orders' }) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} margin={{ left: -18, right: 4 }}>
        <CartesianGrid vertical={false} strokeDasharray="3 3" />
        <XAxis dataKey="label" tickLine={false} axisLine={false} interval="preserveStartEnd" minTickGap={18} />
        <YAxis tickLine={false} axisLine={false} allowDecimals={false} width={44} />
        <Tooltip content={<ChartTooltip money={false} />} cursor={{ fill: 'var(--sand)', opacity: 0.45 }} />
        <Bar dataKey={dataKey} name="orders" radius={[6, 6, 0, 0]} fill="var(--primary)" animationDuration={900} maxBarSize={22} />
      </BarChart>
    </ResponsiveContainer>
  );
}

export function HBar({ data, height = 260, money = true, color = 'var(--primary)' }) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} layout="vertical" margin={{ left: 0, right: 16 }}>
        <XAxis type="number" hide />
        <YAxis type="category" dataKey="name" tickLine={false} axisLine={false} width={130} tick={{ fontSize: 12 }} />
        <Tooltip content={<ChartTooltip money={money} />} cursor={{ fill: 'var(--sand)', opacity: 0.4 }} />
        <Bar dataKey="value" name={money ? 'revenue' : 'count'} radius={[0, 8, 8, 0]} fill={color} animationDuration={1000} barSize={14}>
          {data.map((_, i) => (
            <Cell key={i} fill={SERIES[i % 4]} />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}

export function Donut({ data, size = 170, money = false, center }) {
  const total = data.reduce((s, d) => s + d.value, 0) || 1;
  return (
    <div className="flex flex-col items-center gap-5">
      <div className="relative shrink-0" style={{ width: size, height: size }}>
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie data={data} dataKey="value" innerRadius="66%" outerRadius="96%" paddingAngle={2.5} cornerRadius={4} stroke="none" animationDuration={1000}>
              {data.map((d, i) => (
                <Cell key={d.name} fill={d.color ?? SERIES[i % SERIES.length]} />
              ))}
            </Pie>
            <Tooltip content={<ChartTooltip money={money} />} />
          </PieChart>
        </ResponsiveContainer>
        {center && <div className="pointer-events-none absolute inset-0 grid place-items-center text-center">{center}</div>}
      </div>
      <ul className="w-full flex-1 space-y-2.5 text-sm">
        {data.map((d, i) => (
          <li key={d.name} className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: d.color ?? SERIES[i % SERIES.length] }} />
            <span className="flex-1 truncate text-ink-muted">{d.name}</span>
            <b className="tabular">{money ? compactINR(d.value) : num(d.value)}</b>
            <span className="tabular w-10 text-right text-xs text-ink-muted">{Math.round((d.value / total) * 100)}%</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Tiny inline trend line for stat tiles. */
export function Sparkline({ data, dataKey = 'v', color = '#1d78c8', height = 36 }) {
  return (
    <div style={{ height }} className="mt-3 -mb-1">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 4, bottom: 4, left: 0, right: 0 }}>
          <Line type="monotone" dataKey={dataKey} stroke={color} strokeWidth={2} dot={false} animationDuration={1000} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

export function Legend({ items }) {
  return (
    <div className="flex flex-wrap gap-3 text-xs text-ink-muted">
      {items.map(([label, color, dashed]) => (
        <span key={label} className="flex items-center gap-1.5">
          <span className="h-0.5 w-4 rounded-full" style={{ background: dashed ? 'transparent' : color, borderTop: dashed ? `2px dashed ${color}` : undefined }} />
          {label}
        </span>
      ))}
    </div>
  );
}
