import { CartesianGrid, Line, LineChart, ResponsiveContainer, XAxis, YAxis } from 'recharts';
import { TrendingDown } from 'lucide-react';

const data = [
  { c: 'Mon', comp: 96, mine: 102 }, { c: 'Tue', comp: 96, mine: 101 }, { c: 'Wed', comp: 98, mine: 103 },
  { c: 'Thu', comp: 104, mine: 99 }, { c: 'Fri', comp: 101, mine: 100 }, { c: 'Sat', comp: 110, mine: 97 }, { c: 'Sun', comp: 109, mine: 98 },
];

/** Static demo chart for the landing hero and auth screens. */
export function HeroChart({ compact }: { compact?: boolean }) {
  return (
    <div className="relative">
      <div className="mb-2 flex items-center gap-4 text-xs font-semibold text-slate-300">
        <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-amber-400" /> Competitor price</span>
        <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-emerald-400" /> Your price</span>
      </div>
      {!compact && (
        <div className="absolute right-0 top-0 flex animate-fade-in items-center gap-1.5 rounded-full bg-rose-500 px-3 py-1 text-xs font-bold text-white shadow-lg">
          <TrendingDown className="h-3.5 w-3.5" /> Price drop detected!
        </div>
      )}
      <ResponsiveContainer width="100%" height={compact ? 140 : 240}>
        <LineChart data={data} margin={{ top: 16, right: 8, left: -24, bottom: 0 }}>
          <CartesianGrid stroke="rgba(255,255,255,.08)" vertical={false} />
          <XAxis dataKey="c" tick={{ fill: '#94A3B8', fontSize: 11 }} axisLine={false} tickLine={false} />
          <YAxis tick={{ fill: '#94A3B8', fontSize: 11 }} axisLine={false} tickLine={false} domain={[90, 115]} />
          <Line type="monotone" dataKey="comp" stroke="#FBBF24" strokeWidth={3} dot={{ r: 4, fill: '#fff', strokeWidth: 2 }} />
          <Line type="monotone" dataKey="mine" stroke="#34D399" strokeWidth={3} dot={{ r: 4, fill: '#fff', strokeWidth: 2 }} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
