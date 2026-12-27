import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Pencil, Trash2, Search, ArrowUpDown, ArrowUp, ArrowDown, Calendar } from 'lucide-react';
import type { ComputedEntry, JournalEntry, MarketEvent } from '../types';
import { formatKr, formatNum, formatPct } from '../utils/calculations';

interface JournalTableProps {
  entries: ComputedEntry[];
  events: MarketEvent[];
  focusDate?: string | null;
  onFocusDateHandled?: () => void;
  onEdit: (entry: JournalEntry) => void;
  onDelete: (id: string) => void;
}

type SortKey =
  | 'date'
  | 'monthKey'
  | 'omx30'
  | 'omx30Pct1d'
  | 'portfolioValue'
  | 'portfolioPct1d'
  | 'gainKr'
  | 'usdSek'
  | 'usdSekPct1d'
  | 'nasdaq'
  | 'nasdaqPct1d'
  | 'gold'
  | 'comments';

type SortDir = 'asc' | 'desc';

function pctClass(val: number | null) {
  if (val === null) return 'text-[#9AA1A9] dark:text-[#636C7A]';
  if (val > 0) return 'text-[#0D7A5F] dark:text-[#34D399]';
  if (val < 0) return 'text-[#C23B2B] dark:text-[#F87171]';
  return 'text-[#535B63] dark:text-[#9AA4B2]';
}

function eventBadgeClass(type: MarketEvent['type']) {
  switch (type) {
    case 'FED':
      return 'bg-[#C23B2B]/10 dark:bg-[#F87171]/15 text-[#C23B2B] dark:text-[#F87171] border-[#C23B2B]/20 dark:border-[#F87171]/30';
    case 'EARNINGS':
      return 'bg-[#1D4ED8]/10 dark:bg-[#60A5FA]/15 text-[#1D4ED8] dark:text-[#60A5FA] border-[#1D4ED8]/20 dark:border-[#60A5FA]/30';
    case 'MACRO':
      return 'bg-[#A86B0A]/10 dark:bg-[#F59E0B]/15 text-[#A86B0A] dark:text-[#F59E0B] border-[#A86B0A]/20 dark:border-[#F59E0B]/30';
    case 'HOLIDAY':
      return 'bg-[#7C3AED]/10 dark:bg-[#A78BFA]/15 text-[#7C3AED] dark:text-[#A78BFA] border-[#7C3AED]/20 dark:border-[#A78BFA]/30';
    case 'DIVIDEND':
      return 'bg-[#0D7A5F]/10 dark:bg-[#34D399]/15 text-[#0D7A5F] dark:text-[#34D399] border-[#0D7A5F]/20 dark:border-[#34D399]/30';
    default:
      return 'bg-[#535B63]/10 dark:bg-[#9AA4B2]/15 text-[#535B63] dark:text-[#9AA4B2] border-[#535B63]/20 dark:border-[#9AA4B2]/30';
  }
}

export const JournalTable: React.FC<JournalTableProps> = ({
  entries,
  events,
  focusDate = null,
  onFocusDateHandled,
  onEdit,
  onDelete,
}) => {
  const [yearFilter, setYearFilter] = useState<string>(() => {
    if (focusDate) {
      const yr = focusDate.slice(0, 4);
      if (entries.some((e) => e.date.startsWith(yr))) return yr;
    }
    const currentYear = String(new Date().getFullYear());
    return entries.some((e) => e.date.startsWith(currentYear)) ? currentYear : 'ALL';
  });
  const [monthFilter, setMonthFilter] = useState<string>('ALL');
  const [search, setSearch] = useState('');
  const [onlyEventDays, setOnlyEventDays] = useState(false);
  const [sortKey, setSortKey] = useState<SortKey>('date');
  const [sortDir, setSortDir] = useState<SortDir>('desc');
  const [highlightedDate, setHighlightedDate] = useState<string | null>(null);
  const tableContainerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!focusDate) return;
    const yr = focusDate.slice(0, 4);
    if (entries.some((e) => e.date.startsWith(yr))) {
      setYearFilter(yr);
    } else {
      setYearFilter('ALL');
    }
    setMonthFilter('ALL');
    setSearch('');
    setOnlyEventDays(false);
    setHighlightedDate(focusDate);

    const frame = window.requestAnimationFrame(() => {
      const rowEl = tableContainerRef.current?.querySelector<HTMLTableRowElement>(
        `tr[data-date="${focusDate}"]`
      );
      if (rowEl) {
        rowEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
      onFocusDateHandled?.();
    });

    return () => {
      window.cancelAnimationFrame(frame);
    };
  }, [focusDate, entries, onFocusDateHandled]);

  useEffect(() => {
    if (!highlightedDate) return;
    const timer = window.setTimeout(() => {
      setHighlightedDate(null);
    }, 3200);
    return () => window.clearTimeout(timer);
  }, [highlightedDate]);

  const handleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDir((d) => (d === 'desc' ? 'asc' : 'desc'));
    } else {
      setSortKey(key);
      setSortDir(key === 'comments' ? 'asc' : 'desc');
    }
  };

  const athDate = useMemo(() => {
    let best: ComputedEntry | null = null;
    for (const e of entries) {
      if (e.portfolioValue === null) continue;
      if (!best || e.portfolioValue > (best.portfolioValue as number)) best = e;
    }
    return best?.date ?? null;
  }, [entries]);

  const eventsByDate = useMemo(() => {
    const map = new Map<string, MarketEvent[]>();
    for (const ev of events) {
      const list = map.get(ev.date) || [];
      list.push(ev);
      map.set(ev.date, list);
    }
    return map;
  }, [events]);

  const years = useMemo(() => {
    const counts = new Map<string, number>();
    for (const e of entries) {
      const y = e.date.slice(0, 4);
      counts.set(y, (counts.get(y) || 0) + 1);
    }
    return Array.from(counts.entries()).sort((a, b) => b[0].localeCompare(a[0]));
  }, [entries]);

  const months = useMemo(() => {
    const seen = new Map<string, string>();
    for (const e of entries) {
      if (yearFilter !== 'ALL' && !e.date.startsWith(yearFilter)) continue;
      seen.set(e.monthKey, e.monthLabel);
    }
    return Array.from(seen.entries()).reverse();
  }, [entries, yearFilter]);

  const handleYearChange = (nextYear: string) => {
    setYearFilter(nextYear);
    if (nextYear !== 'ALL' && monthFilter !== 'ALL' && !monthFilter.startsWith(nextYear)) {
      setMonthFilter('ALL');
    }
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = entries.filter((e) => {
      if (yearFilter !== 'ALL' && !e.date.startsWith(yearFilter)) return false;
      if (monthFilter !== 'ALL' && e.monthKey !== monthFilter) return false;
      const dayEvents = eventsByDate.get(e.date) || [];
      if (onlyEventDays && dayEvents.length === 0) return false;
      if (q) {
        const hay = [
          e.date,
          e.monthLabel,
          e.comments,
          ...dayEvents.map((ev) => `${ev.type} ${ev.title} ${ev.notes}`),
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const mult = sortDir === 'asc' ? 1 : -1;
    return [...list].sort((a, b) => {
      const va = a[sortKey];
      const vb = b[sortKey];

      const aEmpty = va === null || va === undefined || va === '';
      const bEmpty = vb === null || vb === undefined || vb === '';
      if (aEmpty && bEmpty) return b.date.localeCompare(a.date);
      if (aEmpty) return 1;
      if (bEmpty) return -1;

      if (typeof va === 'number' && typeof vb === 'number') {
        if (va !== vb) return (va - vb) * mult;
        return b.date.localeCompare(a.date);
      }

      const cmp = String(va).localeCompare(String(vb));
      if (cmp !== 0) return cmp * mult;
      return b.date.localeCompare(a.date);
    });
  }, [entries, yearFilter, monthFilter, search, onlyEventDays, sortKey, sortDir, eventsByDate]);

  const SortHeader: React.FC<{
    col: SortKey;
    label: string;
    align?: 'left' | 'right';
    className?: string;
  }> = ({ col, label, align = 'right', className = '' }) => {
    const active = sortKey === col;
    return (
      <th
        aria-sort={active ? (sortDir === 'asc' ? 'ascending' : 'descending') : 'none'}
        className={`font-semibold whitespace-nowrap select-none ${
          align === 'left' ? 'text-left' : 'text-right'
        } ${className}`}
      >
        <button
          type="button"
          onClick={() => handleSort(col)}
          className={`inline-flex items-center gap-1 w-full py-2.5 px-2.5 hover:text-[#14171A] dark:hover:text-[#ECEFF4] transition-colors cursor-pointer group ${
            align === 'left' ? 'justify-start' : 'justify-end'
          } ${
            active
              ? 'text-[#14171A] dark:text-[#ECEFF4]'
              : 'text-[#535B63] dark:text-[#9AA4B2]'
          }`}
        >
          <span>{label}</span>
          {active ? (
            sortDir === 'asc' ? (
              <ArrowUp className="w-3 h-3 text-[#0D7A5F] dark:text-[#34D399] shrink-0" />
            ) : (
              <ArrowDown className="w-3 h-3 text-[#0D7A5F] dark:text-[#34D399] shrink-0" />
            )
          ) : (
            <ArrowUpDown className="w-3 h-3 opacity-0 group-hover:opacity-50 shrink-0" />
          )}
        </button>
      </th>
    );
  };

  return (
    <div className="bg-white dark:bg-[#161920] border border-[#E4E1D8] dark:border-[#282D38] rounded-lg overflow-hidden">
      {/* Toolbar */}
      <div className="px-4 py-2.5 border-b border-[#E4E1D8] dark:border-[#282D38] bg-[#FAF9F6] dark:bg-[#1A1E26] flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-[#7C848D] dark:text-[#727C8A] absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search comments or events…"
              className="pl-8 pr-3 py-1.5 text-xs bg-white dark:bg-[#161920] border border-[#E4E1D8] dark:border-[#2C3240] rounded-md text-[#14171A] dark:text-[#ECEFF4] placeholder:text-[#9AA1A9] dark:placeholder:text-[#636C7A] focus:outline-none focus:border-[#0D7A5F] dark:focus:border-[#34D399] w-56"
            />
          </div>

          <select
            value={yearFilter}
            onChange={(e) => handleYearChange(e.target.value)}
            className="px-2.5 py-1.5 text-xs bg-white dark:bg-[#161920] border border-[#E4E1D8] dark:border-[#2C3240] rounded-md text-[#14171A] dark:text-[#ECEFF4] focus:outline-none focus:border-[#0D7A5F] dark:focus:border-[#34D399]"
          >
            <option value="ALL">All Years ({entries.length}d)</option>
            {years.map(([year, count]) => (
              <option key={year} value={year}>
                {year} ({count}d)
              </option>
            ))}
          </select>

          <select
            value={monthFilter}
            onChange={(e) => setMonthFilter(e.target.value)}
            className="px-2.5 py-1.5 text-xs bg-white dark:bg-[#161920] border border-[#E4E1D8] dark:border-[#2C3240] rounded-md text-[#14171A] dark:text-[#ECEFF4] focus:outline-none focus:border-[#0D7A5F] dark:focus:border-[#34D399]"
          >
            <option value="ALL">
              {yearFilter === 'ALL' ? 'All Months' : `All of ${yearFilter}`}
            </option>
            {months.map(([key, label]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => setOnlyEventDays((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md border transition-colors cursor-pointer ${
              onlyEventDays
                ? 'bg-[#14171A] text-white border-[#14171A] dark:bg-[#ECEFF4] dark:text-[#0F1115] dark:border-[#ECEFF4]'
                : 'bg-white dark:bg-[#161920] text-[#535B63] dark:text-[#9AA4B2] border-[#E4E1D8] dark:border-[#2C3240] hover:bg-[#F7F6F2] dark:hover:bg-[#1D212A]'
            }`}
          >
            <Calendar className="w-3.5 h-3.5" />
            Event Days
          </button>
        </div>

        <div className="flex items-center gap-3 text-xs text-[#535B63] dark:text-[#9AA4B2]">
          <span className="tabular-nums">{filtered.length} rows</span>
          {(sortKey !== 'date' || sortDir !== 'desc') && (
            <button
              type="button"
              onClick={() => {
                setSortKey('date');
                setSortDir('desc');
              }}
              className="inline-flex items-center gap-1 px-2 py-1 rounded border border-[#E4E1D8] dark:border-[#2C3240] bg-white dark:bg-[#161920] hover:bg-[#F7F6F2] dark:hover:bg-[#1D212A] text-[#14171A] dark:text-[#ECEFF4] cursor-pointer"
            >
              Reset sort
            </button>
          )}
        </div>
      </div>

      {/* Table */}
      <div ref={tableContainerRef} className="overflow-x-auto">
        <table className="w-full text-xs border-collapse">
          <thead>
            <tr className="bg-[#F7F6F2] dark:bg-[#1D212A] border-b border-[#E4E1D8] dark:border-[#282D38] text-[11px] uppercase tracking-wider">
              <SortHeader
                col="date"
                label="Date"
                align="left"
                className="sticky left-0 z-10 bg-[#F7F6F2] dark:bg-[#1D212A] border-r border-[#E4E1D8] dark:border-[#282D38] pl-0.5"
              />
              <SortHeader col="monthKey" label="Month" align="left" />
              <SortHeader col="omx30" label="OMX30" />
              <SortHeader col="omx30Pct1d" label="1D %" />
              <SortHeader
                col="portfolioValue"
                label="Portfolio (Kr)"
                className="bg-[#F1EFE9]/60 dark:bg-[#232834]/70"
              />
              <SortHeader
                col="portfolioPct1d"
                label="1D %"
                className="bg-[#F1EFE9]/60 dark:bg-[#232834]/70"
              />
              <SortHeader
                col="gainKr"
                label="Gain (Kr)"
                className="bg-[#F1EFE9]/60 dark:bg-[#232834]/70"
              />
              <SortHeader col="usdSek" label="USD/SEK" />
              <SortHeader col="usdSekPct1d" label="1D %" />
              <SortHeader col="nasdaq" label="Nasdaq" />
              <SortHeader col="nasdaqPct1d" label="1D %" />
              <SortHeader col="gold" label="Gold ($)" />
              <SortHeader
                col="comments"
                label="Comments & Events"
                align="left"
                className="min-w-[260px]"
              />
              <th className="text-right font-semibold px-3 py-2.5 whitespace-nowrap text-[#535B63] dark:text-[#9AA4B2]">
                Actions
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#EEECE5] dark:divide-[#232833]">
            {filtered.length === 0 ? (
              <tr>
                <td
                  colSpan={14}
                  className="px-6 py-12 text-center text-sm text-[#7C848D] dark:text-[#727C8A]"
                >
                  No journal entries match your filter. Use the bar above to log today&apos;s market
                  close or import your Excel file.
                </td>
              </tr>
            ) : (
              filtered.map((row) => {
                const dayEvents = eventsByDate.get(row.date) || [];
                const isHighlighted = highlightedDate === row.date;
                const isAth = athDate === row.date;
                const portfolioCellBg = isHighlighted || isAth
                  ? ''
                  : 'bg-[#FAF9F6]/70 dark:bg-[#1B1F28]/70';
                return (
                  <tr
                    key={row.id}
                    data-date={row.date}
                    className={`transition-colors group ${
                      isHighlighted
                        ? 'bg-[#E6F4EE] dark:bg-[#16312A] ring-1 ring-inset ring-[#0D7A5F]/40 dark:ring-[#34D399]/40'
                        : isAth
                        ? 'bg-[#FEF9E7] dark:bg-[#2A2312] hover:bg-[#FDF3D0] dark:hover:bg-[#332A15]'
                        : 'hover:bg-[#FAF9F5] dark:hover:bg-[#1E222B]'
                    }`}
                  >
                    <td
                      className={`sticky left-0 z-10 px-3 py-2.5 font-medium text-[#14171A] dark:text-[#ECEFF4] whitespace-nowrap border-r border-[#EEECE5] dark:border-[#232833] tabular-nums ${
                        isHighlighted
                          ? 'bg-[#E6F4EE] dark:bg-[#16312A]'
                          : isAth
                          ? 'bg-[#FEF9E7] dark:bg-[#2A2312] group-hover:bg-[#FDF3D0] dark:group-hover:bg-[#332A15]'
                          : 'bg-white dark:bg-[#161920] group-hover:bg-[#FAF9F5] dark:group-hover:bg-[#1E222B]'
                      }`}
                    >
                      <span>{row.date}</span>
                      {isAth && (
                        <span
                          className="ml-1.5 inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-semibold uppercase tracking-wide bg-[#D97706]/15 dark:bg-[#F59E0B]/20 text-[#A86B0A] dark:text-[#F59E0B]"
                          title="All-Time High portfolio value"
                        >
                          ATH
                        </span>
                      )}
                    </td>
                    <td className="px-2.5 py-2.5 text-[#7C848D] dark:text-[#727C8A] whitespace-nowrap">
                      {row.monthLabel}
                    </td>
                    <td className="px-2.5 py-2.5 text-right tabular-nums text-[#14171A] dark:text-[#ECEFF4] whitespace-nowrap">
                      {formatNum(row.omx30, 2)}
                    </td>
                    <td
                      className={`px-2.5 py-2.5 text-right tabular-nums font-medium whitespace-nowrap ${pctClass(
                        row.omx30Pct1d
                      )}`}
                    >
                      {formatPct(row.omx30Pct1d)}
                    </td>
                    <td
                      className={`px-3 py-2.5 text-right tabular-nums font-semibold text-[#14171A] dark:text-[#ECEFF4] whitespace-nowrap ${portfolioCellBg}`}
                    >
                      {formatKr(row.portfolioValue)}
                      {row.cashFlowKr ? (
                        <span
                          className="ml-1 text-[10px] font-normal text-[#7C848D] dark:text-[#727C8A]"
                          title={`Cash flow adjusted: ${formatKr(row.cashFlowKr, true)}`}
                        >
                          (CF)
                        </span>
                      ) : null}
                    </td>
                    <td
                      className={`px-2.5 py-2.5 text-right tabular-nums font-semibold whitespace-nowrap ${portfolioCellBg} ${pctClass(
                        row.portfolioPct1d
                      )}`}
                    >
                      {formatPct(row.portfolioPct1d)}
                    </td>
                    <td
                      className={`px-3 py-2.5 text-right tabular-nums font-medium whitespace-nowrap ${portfolioCellBg} ${pctClass(
                        row.gainKr
                      )}`}
                    >
                      {formatKr(row.gainKr, true)}
                    </td>
                    <td className="px-2.5 py-2.5 text-right tabular-nums text-[#14171A] dark:text-[#ECEFF4] whitespace-nowrap">
                      {formatNum(row.usdSek, 2)}
                    </td>
                    <td
                      className={`px-2.5 py-2.5 text-right tabular-nums whitespace-nowrap ${pctClass(
                        row.usdSekPct1d
                      )}`}
                    >
                      {formatPct(row.usdSekPct1d)}
                    </td>
                    <td className="px-2.5 py-2.5 text-right tabular-nums text-[#14171A] dark:text-[#ECEFF4] whitespace-nowrap">
                      {formatNum(row.nasdaq, 2)}
                    </td>
                    <td
                      className={`px-2.5 py-2.5 text-right tabular-nums whitespace-nowrap ${pctClass(
                        row.nasdaqPct1d
                      )}`}
                    >
                      {formatPct(row.nasdaqPct1d)}
                    </td>
                    <td className="px-2.5 py-2.5 text-right tabular-nums text-[#A86B0A] dark:text-[#F59E0B] font-medium whitespace-nowrap">
                      {row.gold !== null ? `$${formatNum(row.gold, 2)}` : '—'}
                    </td>
                    <td className="px-3 py-2.5 text-[#2C3238] dark:text-[#CBD5E1] leading-snug">
                      {dayEvents.length > 0 && (
                        <div className="flex flex-wrap gap-1 mb-1">
                          {dayEvents.map((ev) => (
                            <span
                              key={ev.id}
                              className={`inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-semibold border ${eventBadgeClass(
                                ev.type
                              )}`}
                              title={ev.notes || ev.title}
                            >
                              {ev.type}: {ev.title}
                            </span>
                          ))}
                        </div>
                      )}
                      {row.comments ? (
                        <span>{row.comments}</span>
                      ) : dayEvents.length === 0 ? (
                        <span className="text-[#B8B4AA] dark:text-[#4B5563]">—</span>
                      ) : null}
                    </td>
                    <td className="px-3 py-2.5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1 opacity-70 group-hover:opacity-100">
                        <button
                          type="button"
                          onClick={() => onEdit(row)}
                          className="p-1.5 rounded hover:bg-[#EEECE5] dark:hover:bg-[#282E3A] text-[#535B63] dark:text-[#9AA4B2] hover:text-[#14171A] dark:hover:text-[#ECEFF4] cursor-pointer"
                          title="Edit entry"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDelete(row.id)}
                          className="p-1.5 rounded hover:bg-[#C23B2B]/10 dark:hover:bg-[#F87171]/15 text-[#535B63] dark:text-[#9AA4B2] hover:text-[#C23B2B] dark:hover:text-[#F87171] cursor-pointer"
                          title="Delete entry"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
