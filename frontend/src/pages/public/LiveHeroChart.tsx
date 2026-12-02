import { useEffect, useState } from 'react';
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { TrendingDown } from 'lucide-react';

type Pt = { t: string; comp: number; mine: number };

const seed: Pt[] = [
  ['Mon', 96, 102], ['Tue', 97, 101], ['Wed', 99, 103], ['Thu', 104, 100], ['Fri', 101, 100], ['Sat', 108, 98],
  ['Sun', 106, 99], ['Mon', 103, 99], ['Tue', 99, 98], ['Wed', 101, 98], ['Thu', 105, 99], ['Fri', 102, 98],
].map(([t, comp, mine]) => ({ t: t as string, comp: comp as number, mine: mine as number }));

const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

/** Animated "live" chart for the landing hero: a new competitor price arrives every few seconds. */
export function LiveHeroChart() {
  const [data, setData] = useState(seed);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    const id = window.setInterval(() => {
      setData((d) => {
        const last = d[d.length - 1]!;
        const comp = Math.max(92, Math.min(112, Math.round(last.comp + (Math.random() * 8 - 4))));
        const mine = Math.max(94, Math.min(106, Math.round(last.mine + (Math.random() * 3 - 1.5))));
        return [...d.slice(1), { t: days[(days.indexOf(last.t) + 1) % 7]!, comp, mine }];
      });
      setTick((n) => n + 1);
    }, 2600);
    return () => window.clearInterval(id);
  }, []);

  const last = data[data.length - 1]!;
  const prev = data[data.length - 2]!;
  const change = ((last.comp - prev.comp) / prev.comp) * 100;

  return (
    <div className="relative">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-4 text-xs font-semibold text-slate-300">
          <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-amber-400" /> Competitor price</span>
          <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-emerald-400" /> Your price</span>
        </div>
        <span className="flex items-center gap-2 rounded-full bg-emerald-400/10 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider text-emerald-300 ring-1 ring-emerald-400/30">
          <span className="relative flex h-2 w-2"><span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" /><span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-400" /></span>
          Live
        </span>
      </div>
      <ResponsiveContainer width="100%" height={230}>
        <AreaChart data={data} margin={{ top: 8, right: 8, left: -24, bottom: 0 }}>
          <defs>
            <linearGradient id="hcComp" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#FBBF24" stopOpacity={0.45} /><stop offset="100%" stopColor="#FBBF24" stopOpacity={0} /></linearGradient>
            <linearGradient id="hcMine" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#34D399" stopOpacity={0.4} /><stop offset="100%" stopColor="#34D399" stopOpacity={0} /></linearGradient>
          </defs>
          <CartesianGrid stroke="rgba(255,255,255,.07)" vertical={false} />
          <XAxis dataKey="t" tick={{ fill: '#94A3B8', fontSize: 11 }} axisLine={false} tickLine={false} />
          <YAxis tick={{ fill: '#94A3B8', fontSize: 11 }} axisLine={false} tickLine={false} domain={[88, 116]} tickFormatter={(v) => `$${v}`} />
          <Tooltip
            cursor={{ stroke: 'rgba(255,255,255,.2)' }}
            contentStyle={{ background: '#0B1437', border: '1px solid rgba(255,255,255,.15)', borderRadius: 12, color: '#fff', fontSize: 12 }}
            formatter={(v: number, k: string) => [`$${v}.00`, k === 'comp' ? 'Competitor' : 'You']}
          />
          <Area type="monotone" dataKey="comp" stroke="#FBBF24" strokeWidth={3} fill="url(#hcComp)" animationDuration={700} dot={false} activeDot={{ r: 5, fill: '#fff', stroke: '#FBBF24', strokeWidth: 2 }} />
          <Area type="monotone" dataKey="mine" stroke="#34D399" strokeWidth={3} fill="url(#hcMine)" animationDuration={700} dot={false} activeDot={{ r: 5, fill: '#fff', stroke: '#34D399', strokeWidth: 2 }} />
        </AreaChart>
      </ResponsiveContainer>
      <div key={tick} className="mt-3 flex animate-fade-in items-center justify-between rounded-xl bg-white/5 px-4 py-2.5 text-sm ring-1 ring-white/10">
        <span className="text-slate-300">TechMart · Wireless Earbuds Pro X</span>
        <span className="nums flex items-center gap-2 font-bold text-white">
          ${last.comp}.00
          <span className={change <= 0 ? 'text-emerald-400' : 'text-rose-400'}>{change > 0 ? '+' : ''}{change.toFixed(1)}%</span>
          {change < 0 && <TrendingDown className="h-4 w-4 text-emerald-400" />}
        </span>
      </div>
    </div>
  );
}
