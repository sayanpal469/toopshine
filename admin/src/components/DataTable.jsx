import { AnimatePresence, motion } from 'framer-motion';
import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight, ChevronsUpDown, Inbox, Search, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { cn } from '@/lib/utils';
import { Checkbox, EmptyState, Select } from './ui';

/**
 * Searchable, sortable, paginated table with optional row selection + bulk bar.
 * columns: { key, header, cell(row), sort?(row), align?, hideOnMobile?, className?, width? }
 * Backend phase: swap in-memory slicing for server paging (page/limit/q).
 */
export function DataTable({
  rows,
  columns,
  rowKey = (r) => r.id,
  search,
  searchPlaceholder = 'Search…',
  filters,
  toolbar,
  pageSize: initialSize = 12,
  selectable,
  bulkActions,
  onRowClick,
  empty,
  defaultSort,
  className,
  initialQuery = '',
}) {
  const [q, setQ] = useState(initialQuery);
  const [sortKey, setSortKey] = useState(defaultSort?.[0] ?? null);
  const [dir, setDir] = useState(defaultSort?.[1] ?? -1);
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(initialSize);
  const [sel, setSel] = useState(new Set());

  const filtered = useMemo(() => {
    const s = q.trim().toLowerCase();
    let out = s && search ? rows.filter((r) => search(r).toLowerCase().includes(s)) : rows;
    const col = columns.find((c) => c.key === sortKey);
    if (col?.sort) {
      const f = col.sort;
      out = [...out].sort((a, b) => {
        const x = f(a),
          y = f(b);
        return (x > y ? 1 : x < y ? -1 : 0) * dir;
      });
    }
    return out;
  }, [rows, q, search, sortKey, dir, columns]);

  const pages = Math.max(1, Math.ceil(filtered.length / pageSize));
  useEffect(() => setPage(0), [q, rows.length, pageSize]);
  useEffect(() => {
    if (page > pages - 1) setPage(pages - 1);
  }, [page, pages]);
  // drop selections that no longer exist
  useEffect(() => {
    setSel((s) => {
      const ids = new Set(rows.map(rowKey));
      const n = new Set([...s].filter((k) => ids.has(k)));
      return n.size === s.size ? s : n;
    });
  }, [rows, rowKey]);

  const view = filtered.slice(page * pageSize, page * pageSize + pageSize);
  const selectedRows = rows.filter((r) => sel.has(rowKey(r)));
  const allOnPage = view.length > 0 && view.every((r) => sel.has(rowKey(r)));
  const someOnPage = view.some((r) => sel.has(rowKey(r)));
  const toggleAll = () =>
    setSel((s) => {
      const n = new Set(s);
      view.forEach((r) => (allOnPage ? n.delete(rowKey(r)) : n.add(rowKey(r))));
      return n;
    });
  const clear = () => setSel(new Set());

  const sortBy = (key) => {
    if (sortKey === key) setDir((d) => (d === 1 ? -1 : 1));
    else {
      setSortKey(key);
      setDir(-1);
    }
  };

  const align = (c) => cn(c.align === 'right' && 'text-right', c.align === 'center' && 'text-center', c.hideOnMobile && 'hidden md:table-cell');

  return (
    <div className={cn('min-w-0 overflow-hidden rounded-2xl border border-border bg-surface shadow-(--shadow-soft)', className)}>
      {(search || filters || toolbar) && (
        <div className="flex flex-wrap items-center gap-2 border-b border-border p-3">
          {search && (
            <label className="flex h-9 min-w-[13rem] flex-1 items-center gap-2 rounded-xl border border-border bg-surface-2 px-3 transition focus-within:border-accent focus-within:ring-4 focus-within:ring-accent/10 md:max-w-xs">
              <Search className="h-4 w-4 text-ink-muted" />
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={searchPlaceholder} className="h-full min-w-0 flex-1 bg-transparent text-sm outline-none" />
              {q && (
                <button onClick={() => setQ('')} aria-label="Clear search">
                  <X className="h-3.5 w-3.5 text-ink-muted" />
                </button>
              )}
            </label>
          )}
          {filters}
          {toolbar && <div className="ml-auto flex items-center gap-2">{toolbar}</div>}
        </div>
      )}

      <AnimatePresence>
        {selectable && sel.size > 0 && bulkActions && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
            <div className="flex flex-wrap items-center gap-2 border-b border-border bg-primary-soft/70 px-4 py-2 text-sm">
              <b className="text-primary">{sel.size} selected</b>
              <button onClick={clear} className="text-xs font-medium text-ink-muted underline-offset-2 hover:underline">
                Clear
              </button>
              <div className="ml-auto flex flex-wrap gap-2">{bulkActions(selectedRows, clear)}</div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="thin-scroll overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border bg-surface-2 text-left text-[0.72rem] tracking-wide text-ink-muted uppercase">
              {selectable && (
                <th className="w-10 px-4 py-2.5">
                  <Checkbox checked={allOnPage} indeterminate={!allOnPage && someOnPage} onChange={toggleAll} label="Select all on page" />
                </th>
              )}
              {columns.map((c) => (
                <th key={c.key} className={cn('px-4 py-2.5 font-semibold whitespace-nowrap', align(c))} style={c.width ? { width: c.width } : undefined}>
                  {c.sort ? (
                    <button onClick={() => sortBy(c.key)} className={cn('group inline-flex items-center gap-1 uppercase hover:text-ink', sortKey === c.key && 'text-ink')}>
                      {c.header}
                      {sortKey === c.key ? dir === 1 ? <ArrowUp className="h-3 w-3" /> : <ArrowDown className="h-3 w-3" /> : <ChevronsUpDown className="h-3 w-3 opacity-0 transition group-hover:opacity-60" />}
                    </button>
                  ) : (
                    c.header
                  )}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {view.map((row, i) => {
              const k = rowKey(row);
              const on = sel.has(k);
              return (
                <motion.tr
                  key={k}
                  initial={{ opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: Math.min(i, 12) * 0.018, duration: 0.25 }}
                  onClick={() => onRowClick?.(row)}
                  className={cn('border-b border-border/70 transition-colors last:border-0', onRowClick && 'cursor-pointer', on ? 'bg-primary-soft/50' : 'hover:bg-surface-2')}
                >
                  {selectable && (
                    <td className="px-4 py-3">
                      <Checkbox
                        checked={on}
                        label="Select row"
                        onChange={() =>
                          setSel((s) => {
                            const n = new Set(s);
                            if (n.has(k)) n.delete(k);
                            else n.add(k);
                            return n;
                          })
                        }
                      />
                    </td>
                  )}
                  {columns.map((c) => (
                    <td key={c.key} className={cn('px-4 py-3 align-middle', align(c), c.className)}>
                      {c.cell(row)}
                    </td>
                  ))}
                </motion.tr>
              );
            })}
          </tbody>
        </table>
        {view.length === 0 && (empty ?? <EmptyState icon={Inbox} title="Nothing found" text={q ? `No results for “${q}”` : 'No records yet.'} />)}
      </div>

      {filtered.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border px-4 py-2.5 text-xs text-ink-muted">
          <div className="flex items-center gap-2">
            <span className="tabular">
              {page * pageSize + 1}–{Math.min(filtered.length, (page + 1) * pageSize)} of {filtered.length}
            </span>
            <Select value={pageSize} onChange={(e) => setPageSize(Number(e.target.value))} className="h-7 w-auto rounded-lg py-0 pr-7 pl-2 text-xs" aria-label="Rows per page">
              {[12, 25, 50, 100].map((n) => (
                <option key={n} value={n}>
                  {n} / page
                </option>
              ))}
            </Select>
          </div>
          {pages > 1 && (
            <div className="flex items-center gap-1">
              <button disabled={page === 0} onClick={() => setPage(page - 1)} className="grid h-8 w-8 place-items-center rounded-lg hover:bg-sand/60 disabled:opacity-30" aria-label="Previous page">
                <ChevronLeft className="h-4 w-4" />
              </button>
              {Array.from({ length: pages }, (_, i) => i)
                .filter((i) => i === 0 || i === pages - 1 || Math.abs(i - page) <= 1)
                .map((i, k, arr) => (
                  <span key={i} className="flex items-center">
                    {k > 0 && arr[k - 1] !== i - 1 && <span className="px-1">…</span>}
                    <button onClick={() => setPage(i)} className={cn('tabular h-8 min-w-8 rounded-lg px-2 font-semibold transition', i === page ? 'bg-primary text-primary-fg' : 'hover:bg-sand/60')}>
                      {i + 1}
                    </button>
                  </span>
                ))}
              <button disabled={page >= pages - 1} onClick={() => setPage(page + 1)} className="grid h-8 w-8 place-items-center rounded-lg hover:bg-sand/60 disabled:opacity-30" aria-label="Next page">
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/** Compact pill filter used in table toolbars. */
export function FilterSelect({ value, onChange, options, label }) {
  return (
    <Select value={value} onChange={(e) => onChange(e.target.value)} aria-label={label} className="h-9 w-auto min-w-36 bg-surface-2 text-[0.82rem]">
      {options.map((o) => {
        const [v, l] = Array.isArray(o) ? o : [o, o];
        return (
          <option key={v} value={v}>
            {l}
          </option>
        );
      })}
    </Select>
  );
}
