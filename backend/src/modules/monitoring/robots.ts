/**
 * Minimal robots.txt support (spec §14 "respect robots.txt"): fetches /robots.txt once per origin per hour,
 * applies the most specific Allow/Disallow for our user agent (or *).
 */
const cache = new Map<string, { at: number; rules: { allow: boolean; path: string }[] }>();
const TTL = 3600_000;

export async function robotsAllowed(url: string, userAgent: string): Promise<boolean> {
  const u = new URL(url);
  const origin = u.origin;
  let entry = cache.get(origin);
  if (!entry || Date.now() - entry.at > TTL) {
    entry = { at: Date.now(), rules: await load(origin, userAgent) };
    cache.set(origin, entry);
  }
  const path = u.pathname + u.search;
  let best: { allow: boolean; path: string } | null = null;
  for (const r of entry.rules) {
    if (!r.path || !matches(path, r.path)) continue;
    if (!best || r.path.length > best.path.length || (r.path.length === best.path.length && r.allow)) best = r;
  }
  return best ? best.allow : true;
}

function matches(path: string, pattern: string) {
  const re = new RegExp('^' + pattern.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\\\$$/, '$'));
  return re.test(path);
}

async function load(origin: string, userAgent: string) {
  try {
    const res = await fetch(`${origin}/robots.txt`, { signal: AbortSignal.timeout(5000), headers: { 'User-Agent': userAgent }, redirect: 'follow' });
    if (!res.ok) return [];
    return parse((await res.text()).slice(0, 500_000), userAgent);
  } catch {
    return [];
  }
}

export function parse(txt: string, userAgent: string) {
  const token = userAgent.split('/')[0]!.toLowerCase();
  const groups: { agents: string[]; rules: { allow: boolean; path: string }[] }[] = [];
  let current: (typeof groups)[number] | null = null;
  let lastWasAgent = false;
  for (const line of txt.split(/\r?\n/)) {
    const clean = line.replace(/#.*/, '').trim();
    const idx = clean.indexOf(':');
    if (idx < 0) continue;
    const key = clean.slice(0, idx).trim().toLowerCase();
    const val = clean.slice(idx + 1).trim();
    if (key === 'user-agent') {
      if (!current || !lastWasAgent) groups.push((current = { agents: [], rules: [] }));
      current.agents.push(val.toLowerCase());
      lastWasAgent = true;
    } else {
      lastWasAgent = false;
      if (!current) continue;
      if (key === 'allow' || key === 'disallow') current.rules.push({ allow: key === 'allow', path: val });
    }
  }
  const specific = groups.find((g) => g.agents.some((a) => a !== '*' && token.includes(a)));
  return (specific ?? groups.find((g) => g.agents.includes('*')))?.rules ?? [];
}
