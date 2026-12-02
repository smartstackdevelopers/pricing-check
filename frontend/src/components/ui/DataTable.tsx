import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight, ChevronsUpDown, Search } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useDebounced } from '@/lib/hooks';
import { Input } from './Form';
import { EmptyState, ErrorState, Skeleton } from './Display';

export interface Column<T> {
  key: string;
  header: ReactNode;
  cell: (row: T) => ReactNode;
  sortValue?: (row: T) => string | number | null | undefined;
  className?: string;
  headerClassName?: string;
  hideOnMobile?: boolean;
}

interface Props<T> {
  rows: T[] | null;
  columns: Column<T>[];
  rowKey: (row: T) => string;
  loading?: boolean;
  error?: string | null;
  onRetry?: () => void;
  searchable?: (row: T) => string;
  searchPlaceholder?: string;
  filters?: ReactNode;
  toolbarRight?: ReactNode;
  pageSize?: number;
  onRowClick?: (row: T) => void;
  selectable?: boolean;
  selected?: string[];
  onSelectedChange?: (ids: string[]) => void;
  bulkBar?: (ids: string[]) => ReactNode;
  empty?: ReactNode;
  defaultSort?: { key: string; dir: 'asc' | 'desc' };
  mobileCard?: (row: T) => ReactNode;
  dense?: boolean;
}

/**
 * Generic table: search, sort, pagination, row selection with bulk actions, skeleton/empty/error states
 * and a stacked-card layout on small screens. Client-side today; switch to server params when the API is live.
 */
export function DataTable<T>({
  rows, columns, rowKey, loading, error, onRetry, searchable, searchPlaceholder = 'Search…', filters, toolbarRight, pageSize = 10,
  onRowClick, selectable, selected = [], onSelectedChange, bulkBar, empty, defaultSort, mobileCard, dense,
}: Props<T>) {
  const [q, setQ] = useState('');
  const dq = useDebounced(q);
  const [sort, setSort] = useState(defaultSort ?? null);
  const [page, setPage] = useState(1);

  const filtered = useMemo(() => {
    let r = rows ?? [];
    if (dq && searchable) {
      const s = dq.toLowerCase();
      r = r.filter((x) => searchable(x).toLowerCase().includes(s));
    }
    if (sort) {
      const col = columns.find((c) => c.key === sort.key);
      if (col?.sortValue) {
        r = [...r].sort((a, b) => {
          const va = col.sortValue!(a) ?? '';
          const vb = col.sortValue!(b) ?? '';
          const cmp = typeof va === 'number' && typeof vb === 'number' ? va - vb : String(va).localeCompare(String(vb));
          return sort.dir === 'asc' ? cmp : -cmp;
        });
      }
    }
    return r;
  }, [rows, dq, sort, searchable, columns]);

  const pages = Math.max(1, Math.ceil(filtered.length / pageSize));
  useEffect(() => setPage(1), [dq, rows?.length]);
  useEffect(() => {
    if (page > pages) setPage(pages);
  }, [page, pages]);
  const visible = filtered.slice((page - 1) * pageSize, page * pageSize);

  const allIds = visible.map(rowKey);
  const allChecked = allIds.length > 0 && allIds.every((id) => selected.includes(id));
  const toggleAll = () =>
    onSelectedChange?.(allChecked ? selected.filter((id) => !allIds.includes(id)) : [...new Set([...selected, ...allIds])]);
  const toggle = (id: string) => onSelectedChange?.(selected.includes(id) ? selected.filter((x) => x !== id) : [...selected, id]);

  const toggleSort = (key: string) =>
    setSort((s) => (s?.key === key ? (s.dir === 'asc' ? { key, dir: 'desc' } : null) : { key, dir: 'asc' }));

  const showToolbar = searchable || filters || toolbarRight;

  return (
    <div className="card overflow-hidden">
      {showToolbar && (
        <div className="flex flex-col gap-3 border-b border-slate-100 p-3 lg:flex-row lg:items-center">
          {searchable && (
            <Input icon={<Search className="h-4 w-4" />} placeholder={searchPlaceholder} value={q} onChange={(e) => setQ(e.target.value)} className="lg:max-w-xs" aria-label="Search" />
          )}
          {filters && <div className="flex flex-wrap items-center gap-2">{filters}</div>}
          {toolbarRight && <div className="flex flex-wrap items-center gap-2 lg:ml-auto">{toolbarRight}</div>}
        </div>
      )}

      {selectable && selected.length > 0 && bulkBar && (
        <div className="flex flex-wrap items-center gap-2 border-b border-primary-100 bg-primary-50 px-4 py-2 text-sm">
          <span className="font-semibold text-primary-800">{selected.length} selected</span>
          <button className="text-xs text-primary-700 underline" onClick={() => onSelectedChange?.([])}>Clear</button>
          <div className="ml-auto flex flex-wrap gap-2">{bulkBar(selected)}</div>
        </div>
      )}

      {error ? (
        <ErrorState message={error} onRetry={onRetry} />
      ) : (
        <>
          {/* desktop table */}
          <div className={cn('scrollbar-thin overflow-x-auto', mobileCard && 'hidden md:block')}>
            <table className="min-w-full divide-y divide-slate-100">
              <thead className="bg-slate-50/80">
                <tr>
                  {selectable && (
                    <th className="w-10 px-4 py-2.5">
                      <input type="checkbox" className="h-4 w-4 accent-primary-600" checked={allChecked} onChange={toggleAll} aria-label="Select all" />
                    </th>
                  )}
                  {columns.map((c) => (
                    <th key={c.key} className={cn('th', c.headerClassName)}>
                      {c.sortValue ? (
                        <button className="inline-flex items-center gap-1 hover:text-slate-800" onClick={() => toggleSort(c.key)}>
                          {c.header}
                          {sort?.key === c.key ? (sort.dir === 'asc' ? <ArrowUp className="h-3 w-3" /> : <ArrowDown className="h-3 w-3" />) : <ChevronsUpDown className="h-3 w-3 opacity-40" />}
                        </button>
                      ) : (
                        c.header
                      )}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {loading && !rows
                  ? Array.from({ length: 6 }).map((_, i) => (
                      <tr key={i}>
                        {selectable && <td className="td"><Skeleton className="h-4 w-4" /></td>}
                        {columns.map((c) => (
                          <td key={c.key} className="td"><Skeleton className="h-4 w-full max-w-[140px]" /></td>
                        ))}
                      </tr>
                    ))
                  : visible.map((r) => {
                      const id = rowKey(r);
                      return (
                        <tr
                          key={id}
                          onClick={onRowClick ? () => onRowClick(r) : undefined}
                          className={cn('transition', onRowClick && 'cursor-pointer hover:bg-slate-50', selected.includes(id) && 'bg-primary-50/40')}
                        >
                          {selectable && (
                            <td className="td" onClick={(e) => e.stopPropagation()}>
                              <input type="checkbox" className="h-4 w-4 accent-primary-600" checked={selected.includes(id)} onChange={() => toggle(id)} aria-label="Select row" />
                            </td>
                          )}
                          {columns.map((c) => (
                            <td key={c.key} className={cn('td', dense && 'py-2', c.className)}>{c.cell(r)}</td>
                          ))}
                        </tr>
                      );
                    })}
              </tbody>
            </table>
          </div>

          {/* mobile cards */}
          {mobileCard && (
            <div className="divide-y divide-slate-100 md:hidden">
              {loading && !rows
                ? Array.from({ length: 4 }).map((_, i) => <div key={i} className="p-4"><Skeleton className="h-14" /></div>)
                : visible.map((r) => (
                    <div key={rowKey(r)} className="p-4" onClick={onRowClick ? () => onRowClick(r) : undefined}>
                      {mobileCard(r)}
                    </div>
                  ))}
            </div>
          )}

          {!loading && rows && filtered.length === 0 && (empty ?? <EmptyState title={q ? 'No results' : 'Nothing here yet'} description={q ? `Nothing matches “${q}”. Try another search.` : undefined} />)}

          {filtered.length > pageSize && (
            <div className="flex flex-col items-center justify-between gap-3 border-t border-slate-100 px-4 py-3 text-xs text-slate-500 sm:flex-row">
              <span>
                Showing <b className="text-slate-700">{(page - 1) * pageSize + 1}</b>–<b className="text-slate-700">{Math.min(page * pageSize, filtered.length)}</b> of{' '}
                <b className="text-slate-700">{filtered.length}</b>
              </span>
              <div className="flex items-center gap-1">
                <button className="rounded-md border border-slate-200 p-1.5 hover:bg-slate-50 disabled:opacity-40" disabled={page === 1} onClick={() => setPage(page - 1)} aria-label="Previous page">
                  <ChevronLeft className="h-4 w-4" />
                </button>
                {Array.from({ length: pages }, (_, i) => i + 1)
                  .filter((p) => p === 1 || p === pages || Math.abs(p - page) <= 1)
                  .map((p, i, arr) => (
                    <span key={p} className="flex items-center">
                      {i > 0 && arr[i - 1] !== p - 1 && <span className="px-1">…</span>}
                      <button
                        onClick={() => setPage(p)}
                        className={cn('min-w-[30px] rounded-md px-2 py-1 font-semibold', p === page ? 'bg-primary-600 text-white' : 'text-slate-600 hover:bg-slate-100')}
                      >
                        {p}
                      </button>
                    </span>
                  ))}
                <button className="rounded-md border border-slate-200 p-1.5 hover:bg-slate-50 disabled:opacity-40" disabled={page === pages} onClick={() => setPage(page + 1)} aria-label="Next page">
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}

/** Small select used in table filter bars. */
export function FilterSelect({ value, onChange, options, label }: { value: string; onChange: (v: string) => void; options: { value: string; label: string }[]; label: string }) {
  return (
    <select aria-label={label} value={value} onChange={(e) => onChange(e.target.value)} className="input h-9 w-auto py-1.5 pr-8 text-xs">
      {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
    </select>
  );
}
