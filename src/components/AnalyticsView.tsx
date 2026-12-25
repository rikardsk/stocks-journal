import React, { useMemo, useState } from 'react';
import { ArrowUpDown, ArrowUp, ArrowDown } from 'lucide-react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  BarChart,
  Bar,
  Cell,
  ReferenceLine,
  AreaChart,
  Area,
} from 'recharts';
import type { ComputedEntry, MarketEvent } from '../types';
import {
  computeMonthlySummaries,
  filterAndRebaseEntries,
  formatKr,
  formatPct,
  type TimeframeKey,
} from '../utils/calculations';

const TIMEFRAMES: TimeframeKey[] = ['1W', '1M', '3M', 'YTD', '1Y', 'ALL'];

interface AnalyticsViewProps {
  entries: ComputedEntry[];
  events: MarketEvent[];
  darkMode?: boolean;
}

function pctClass(val: number | null) {
  if (val === null) return 'text-[#7C848D] dark:text-[#636C7A]';
  if (val > 0) return 'text-[#0D7A5F] dark:text-[#34D399]';
  if (val < 0) return 'text-[#C23B2B] dark:text-[#F87171]';
  return 'text-[#535B63] dark:text-[#9AA4B2]';
}

export const AnalyticsView: React.FC<AnalyticsViewProps> = ({
  entries,
  events,
  darkMode = false,
}) => {
  const [timeframe, setTimeframe] = useState<TimeframeKey>('ALL');
  const [showGold, setShowGold] = useState(false);
  const [showEventLines, setShowEventLines] = useState(true);

  const scopedEntries = useMemo(
    () => filterAndRebaseEntries(entries, timeframe),
    [entries, timeframe]
  );

  const [monthSortKey, setMonthSortKey] = useState<
    | 'monthKey'
    | 'tradingDays'
    | 'startPortfolio'
    | 'endPortfolio'
    | 'gainKr'
    | 'portfolioPct'
    | 'omx30Pct'
    | 'nasdaqPct'
    | 'alphaVsOmx'
    | 'winRatePct'
  >('monthKey');
  const [monthSortDir, setMonthSortDir] = useState<'asc' | 'desc'>('desc');

  const monthly = useMemo(() => {
    const raw = computeMonthlySummaries(scopedEntries);
    const mult = monthSortDir === 'asc' ? 1 : -1;
    return [...raw].sort((a, b) => {
      const va = a[monthSortKey];
      const vb = b[monthSortKey];
      if (va === null && vb === null) return 0;
      if (va === null) return 1;
      if (vb === null) return -1;
      if (typeof va === 'number' && typeof vb === 'number') {
        return (va - vb) * mult;
      }
      return String(va).localeCompare(String(vb)) * mult;
    });
  }, [scopedEntries, monthSortKey, monthSortDir]);

  const handleMonthSort = (col: typeof monthSortKey) => {
    if (monthSortKey === col) {
      setMonthSortDir((d) => (d === 'desc' ? 'asc' : 'desc'));
    } else {
      setMonthSortKey(col);
      setMonthSortDir('desc');
    }
  };

  const chartColors = {
    grid: darkMode ? '#242935' : '#ECEAE3',
    axis: darkMode ? '#2E3442' : '#E4E1D8',
    tick: darkMode ? '#8B95A5' : '#7C848D',
    refLine: darkMode ? '#3A4152' : '#D0CBC0',
    portfolio: darkMode ? '#34D399' : '#0D7A5F',
    loss: darkMode ? '#F87171' : '#C23B2B',
    omx: darkMode ? '#60A5FA' : '#2563EB',
    nasdaq: darkMode ? '#A78BFA' : '#7C3AED',
    gold: darkMode ? '#F59E0B' : '#D97706',
    tooltipBg: darkMode ? '#1B1F28' : '#FFFFFF',
    tooltipBorder: darkMode ? '#2E3442' : '#E4E1D8',
    tooltipText: darkMode ? '#ECEFF4' : '#14171A',
  };

  const MonthSortHeader: React.FC<{
    col: typeof monthSortKey;
    label: string;
    align?: 'left' | 'right';
    className?: string;
  }> = ({ col, label, align = 'right', className = '' }) => {
    const active = monthSortKey === col;
    return (
      <th
        aria-sort={active ? (monthSortDir === 'asc' ? 'ascending' : 'descending') : 'none'}
        className={`font-semibold whitespace-nowrap select-none ${
          align === 'left' ? 'text-left' : 'text-right'
        } ${className}`}
      >
        <button
          type="button"
          onClick={() => handleMonthSort(col)}
          className={`inline-flex items-center gap-1 w-full py-2.5 px-3 hover:text-[#14171A] dark:hover:text-[#ECEFF4] transition-colors cursor-pointer group ${
            align === 'left' ? 'justify-start' : 'justify-end'
          } ${
            active
              ? 'text-[#14171A] dark:text-[#ECEFF4]'
              : 'text-[#535B63] dark:text-[#9AA4B2]'
          }`}
        >
          <span>{label}</span>
          {active ? (
            monthSortDir === 'asc' ? (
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

  const chartEvents = useMemo(() => {
    const entryDates = new Set(scopedEntries.map((e) => e.date));
    return events.filter(
      (ev) =>
        entryDates.has(ev.date) &&
        (ev.type === 'FED' || ev.type === 'EARNINGS' || ev.impact === 'high')
    );
  }, [scopedEntries, events]);

  const periodStats = useMemo(() => {
    if (scopedEntries.length < 2) return null;
    const last = scopedEntries[scopedEntries.length - 1];
    const gainKr = scopedEntries.slice(1).reduce((s, e) => s + (e.gainKr ?? 0), 0);
    const portPct = last.indexedPortfolio !== null ? last.indexedPortfolio - 100 : null;
    const omxPct = last.indexedOmx30 !== null ? last.indexedOmx30 - 100 : null;
    const nasdaqPct = last.indexedNasdaq !== null ? last.indexedNasdaq - 100 : null;
    return {
      from: scopedEntries[0].date,
      to: last.date,
      gainKr,
      portPct,
      omxPct,
      nasdaqPct,
    };
  }, [scopedEntries]);

  if (entries.length < 2) {
    return (
      <div className="bg-white dark:bg-[#161920] border border-[#E4E1D8] dark:border-[#282D38] rounded-lg p-12 text-center text-sm text-[#7C848D] dark:text-[#727C8A]">
        Add at least 2 journal entries to unlock performance charts and monthly analytics.
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Timeframe selector bar */}
      <div className="bg-white dark:bg-[#161920] border border-[#E4E1D8] dark:border-[#282D38] rounded-lg px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1">
          {TIMEFRAMES.map((tf) => (
            <button
              key={tf}
              type="button"
              onClick={() => setTimeframe(tf)}
              className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                timeframe === tf
                  ? 'bg-[#14171A] text-white dark:bg-[#ECEFF4] dark:text-[#0F1115]'
                  : 'text-[#535B63] dark:text-[#9AA4B2] hover:bg-[#F1EFE9] dark:hover:bg-[#1D212A] hover:text-[#14171A] dark:hover:text-[#ECEFF4]'
              }`}
            >
              {tf}
            </button>
          ))}
        </div>

        {periodStats && (
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs tabular-nums text-[#535B63] dark:text-[#9AA4B2]">
            <span className="text-[#7C848D] dark:text-[#727C8A]">
              {periodStats.from} → {periodStats.to} ({scopedEntries.length}d)
            </span>
            <span>
              Portfolio:{' '}
              <strong className={pctClass(periodStats.portPct)}>
                {formatPct(periodStats.portPct)}
              </strong>{' '}
              <span className={pctClass(periodStats.gainKr)}>
                ({formatKr(periodStats.gainKr, true)})
              </span>
            </span>
            <span>
              OMX30:{' '}
              <strong className={pctClass(periodStats.omxPct)}>
                {formatPct(periodStats.omxPct)}
              </strong>
            </span>
            <span>
              Nasdaq:{' '}
              <strong className={pctClass(periodStats.nasdaqPct)}>
                {formatPct(periodStats.nasdaqPct)}
              </strong>
            </span>
          </div>
        )}
      </div>

      {/* Relative Performance (Base 100) */}
      <div className="bg-white dark:bg-[#161920] border border-[#E4E1D8] dark:border-[#282D38] rounded-lg p-4">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <div>
            <h2 className="text-sm font-semibold text-[#14171A] dark:text-[#ECEFF4]">
              Indexed Performance (Base = 100)
            </h2>
            <p className="text-xs text-[#7C848D] dark:text-[#727C8A]">
              Compare your portfolio&apos;s cumulative return against OMXS30 and Nasdaq, with FED &amp; Earnings markers
            </p>
          </div>
          <div className="flex items-center gap-3 text-xs">
            <label className="inline-flex items-center gap-1.5 text-[#535B63] dark:text-[#9AA4B2] cursor-pointer">
              <input
                type="checkbox"
                checked={showGold}
                onChange={(e) => setShowGold(e.target.checked)}
                className="accent-[#A86B0A]"
              />
              Overlay Gold
            </label>
            <label className="inline-flex items-center gap-1.5 text-[#535B63] dark:text-[#9AA4B2] cursor-pointer">
              <input
                type="checkbox"
                checked={showEventLines}
                onChange={(e) => setShowEventLines(e.target.checked)}
                className="accent-[#14171A] dark:accent-[#34D399]"
              />
              Event Markers
            </label>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-4 mb-3 text-xs">
          <span className="inline-flex items-center gap-1.5 font-medium text-[#14171A] dark:text-[#ECEFF4]">
            <span className="w-3 h-0.5 inline-block" style={{ backgroundColor: chartColors.portfolio }} /> Portfolio
          </span>
          <span className="inline-flex items-center gap-1.5 text-[#535B63] dark:text-[#9AA4B2]">
            <span className="w-3 h-0.5 inline-block" style={{ backgroundColor: chartColors.omx }} /> OMXS30
          </span>
          <span className="inline-flex items-center gap-1.5 text-[#535B63] dark:text-[#9AA4B2]">
            <span className="w-3 h-0.5 inline-block" style={{ backgroundColor: chartColors.nasdaq }} /> Nasdaq
          </span>
          {showGold && (
            <span className="inline-flex items-center gap-1.5 text-[#A86B0A] dark:text-[#F59E0B]">
              <span className="w-3 h-0.5 inline-block" style={{ backgroundColor: chartColors.gold }} /> Gold
            </span>
          )}
        </div>

        <div className="h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={scopedEntries} margin={{ top: 10, right: 16, left: 0, bottom: 4 }}>
              <CartesianGrid strokeDasharray="3 3" stroke={chartColors.grid} vertical={false} />
              <XAxis
                dataKey="date"
                tick={{ fontSize: 11, fill: chartColors.tick }}
                tickFormatter={(v: string) => v.slice(5)}
                axisLine={{ stroke: chartColors.axis }}
                tickLine={false}
              />
              <YAxis
                domain={['auto', 'auto']}
                tick={{ fontSize: 11, fill: chartColors.tick }}
                axisLine={false}
                tickLine={false}
                width={42}
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: chartColors.tooltipBg,
                  borderColor: chartColors.tooltipBorder,
                  color: chartColors.tooltipText,
                  borderRadius: '8px',
                  fontSize: '12px',
                  boxShadow: '0 4px 16px rgba(0,0,0,0.18)',
                }}
                labelStyle={{ color: chartColors.tooltipText, fontWeight: 600 }}
                formatter={(value: unknown, name: string) => {
                  const num = Number(value);
                  const pct = Number.isFinite(num)
                    ? ` (${num >= 100 ? '+' : ''}${(num - 100).toFixed(2)}%)`
                    : '';
                  return [`${Number.isFinite(num) ? num.toFixed(2) : '—'}${pct}`, name];
                }}
              />
              <ReferenceLine y={100} stroke={chartColors.refLine} strokeDasharray="2 2" />
              {showEventLines &&
                chartEvents.map((ev, idx) => (
                  <ReferenceLine
                    key={ev.id}
                    x={ev.date}
                    stroke={
                      ev.type === 'FED'
                        ? chartColors.loss
                        : ev.type === 'EARNINGS'
                        ? chartColors.omx
                        : chartColors.gold
                    }
                    strokeDasharray="3 3"
                    strokeOpacity={0.5}
                    label={{
                      value: ev.type === 'EARNINGS' ? 'ERN' : ev.type === 'MACRO' ? 'MAC' : ev.type,
                      position: idx % 2 === 0 ? 'insideTopRight' : 'insideBottomRight',
                      fill:
                        ev.type === 'FED'
                          ? chartColors.loss
                          : ev.type === 'EARNINGS'
                          ? chartColors.omx
                          : chartColors.gold,
                      fontSize: 9,
                      fontWeight: 600,
                    }}
                  />
                ))}
              <Line
                type="monotone"
                dataKey="indexedPortfolio"
                name="Portfolio"
                stroke={chartColors.portfolio}
                strokeWidth={2.2}
                dot={false}
                activeDot={{ r: 4 }}
              />
              <Line
                type="monotone"
                dataKey="indexedOmx30"
                name="OMXS30"
                stroke={chartColors.omx}
                strokeWidth={1.6}
                dot={false}
              />
              <Line
                type="monotone"
                dataKey="indexedNasdaq"
                name="Nasdaq"
                stroke={chartColors.nasdaq}
                strokeWidth={1.6}
                dot={false}
              />
              {showGold && (
                <Line
                  type="monotone"
                  dataKey="indexedGold"
                  name="Gold"
                  stroke={chartColors.gold}
                  strokeWidth={1.5}
                  strokeDasharray="4 2"
                  dot={false}
                />
              )}
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Two-column charts: Equity Curve + Daily Gain/Loss (Kr) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="bg-white dark:bg-[#161920] border border-[#E4E1D8] dark:border-[#282D38] rounded-lg p-4">
          <h3 className="text-sm font-semibold text-[#14171A] dark:text-[#ECEFF4] mb-1">
            Portfolio Equity Curve (Kr)
          </h3>
          <p className="text-xs text-[#7C848D] dark:text-[#727C8A] mb-4">
            Total account value in SEK over time
          </p>
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={scopedEntries} margin={{ top: 6, right: 12, left: 4, bottom: 0 }}>
                <defs>
                  <linearGradient id="equityFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor={chartColors.portfolio} stopOpacity={0.22} />
                    <stop offset="95%" stopColor={chartColors.portfolio} stopOpacity={0.01} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke={chartColors.grid} vertical={false} />
                <XAxis
                  dataKey="date"
                  tick={{ fontSize: 11, fill: chartColors.tick }}
                  tickFormatter={(v: string) => v.slice(5)}
                  axisLine={{ stroke: chartColors.axis }}
                  tickLine={false}
                />
                <YAxis
                  domain={['auto', 'auto']}
                  tick={{ fontSize: 11, fill: chartColors.tick }}
                  tickFormatter={(v: number) => `${Math.round(v / 1000)}k`}
                  axisLine={false}
                  tickLine={false}
                  width={48}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: chartColors.tooltipBg,
                    borderColor: chartColors.tooltipBorder,
                    color: chartColors.tooltipText,
                    borderRadius: '8px',
                    fontSize: '12px',
                  }}
                  labelStyle={{ color: chartColors.tooltipText, fontWeight: 600 }}
                  formatter={(v: unknown) => [formatKr(Number(v)), 'Portfolio']}
                />
                <Area
                  type="monotone"
                  dataKey="portfolioValue"
                  stroke={chartColors.portfolio}
                  strokeWidth={2}
                  fill="url(#equityFill)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white dark:bg-[#161920] border border-[#E4E1D8] dark:border-[#282D38] rounded-lg p-4">
          <h3 className="text-sm font-semibold text-[#14171A] dark:text-[#ECEFF4] mb-1">
            Daily Gain / Loss (Kr)
          </h3>
          <p className="text-xs text-[#7C848D] dark:text-[#727C8A] mb-4">
            Net daily P&amp;L adjusted for cash flows
          </p>
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={scopedEntries.slice(1)}
                margin={{ top: 6, right: 12, left: 4, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke={chartColors.grid} vertical={false} />
                <XAxis
                  dataKey="date"
                  tick={{ fontSize: 11, fill: chartColors.tick }}
                  tickFormatter={(v: string) => v.slice(5)}
                  axisLine={{ stroke: chartColors.axis }}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fontSize: 11, fill: chartColors.tick }}
                  tickFormatter={(v: number) => `${Math.round(v / 1000)}k`}
                  axisLine={false}
                  tickLine={false}
                  width={48}
                />
                <ReferenceLine y={0} stroke={chartColors.refLine} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: chartColors.tooltipBg,
                    borderColor: chartColors.tooltipBorder,
                    color: chartColors.tooltipText,
                    borderRadius: '8px',
                    fontSize: '12px',
                  }}
                  labelStyle={{ color: chartColors.tooltipText, fontWeight: 600 }}
                  formatter={(v: unknown) => [formatKr(Number(v), true), 'Daily P&L']}
                />
                <Bar dataKey="gainKr" radius={[2, 2, 0, 0]}>
                  {scopedEntries.slice(1).map((entry) => (
                    <Cell
                      key={entry.id}
                      fill={(entry.gainKr ?? 0) >= 0 ? chartColors.portfolio : chartColors.loss}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Monthly Performance Summary Table */}
      <div className="bg-white dark:bg-[#161920] border border-[#E4E1D8] dark:border-[#282D38] rounded-lg overflow-hidden">
        <div className="px-4 py-3 border-b border-[#E4E1D8] dark:border-[#282D38] bg-[#FAF9F6] dark:bg-[#1A1E26]">
          <h3 className="text-sm font-semibold text-[#14171A] dark:text-[#ECEFF4]">
            Monthly Performance Breakdown
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs border-collapse">
            <thead>
              <tr className="bg-[#F7F6F2] dark:bg-[#1D212A] border-b border-[#E4E1D8] dark:border-[#282D38] text-[11px] uppercase tracking-wider">
                <MonthSortHeader col="monthKey" label="Month" align="left" className="pl-1" />
                <MonthSortHeader col="tradingDays" label="Days" />
                <MonthSortHeader col="startPortfolio" label="Start (Kr)" />
                <MonthSortHeader col="endPortfolio" label="End (Kr)" />
                <MonthSortHeader col="gainKr" label="Gain (Kr)" />
                <MonthSortHeader col="portfolioPct" label="Portfolio %" />
                <MonthSortHeader col="omx30Pct" label="OMXS30 %" />
                <MonthSortHeader col="nasdaqPct" label="Nasdaq %" />
                <MonthSortHeader col="alphaVsOmx" label="Alpha vs OMX" />
                <MonthSortHeader col="winRatePct" label="Win Rate" className="pr-1" />
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EEECE5] dark:divide-[#232833]">
              {monthly.map((m) => (
                <tr key={m.monthKey} className="hover:bg-[#FAF9F5] dark:hover:bg-[#1E222B]">
                  <td className="px-4 py-2.5 font-semibold text-[#14171A] dark:text-[#ECEFF4]">
                    {m.monthLabel}
                  </td>
                  <td className="px-3 py-2.5 text-right tabular-nums text-[#535B63] dark:text-[#9AA4B2]">
                    {m.tradingDays}
                  </td>
                  <td className="px-3 py-2.5 text-right tabular-nums text-[#535B63] dark:text-[#9AA4B2]">
                    {formatKr(m.startPortfolio)}
                  </td>
                  <td className="px-3 py-2.5 text-right tabular-nums font-medium text-[#14171A] dark:text-[#ECEFF4]">
                    {formatKr(m.endPortfolio)}
                  </td>
                  <td
                    className={`px-3 py-2.5 text-right tabular-nums font-semibold ${pctClass(
                      m.gainKr
                    )}`}
                  >
                    {formatKr(m.gainKr, true)}
                  </td>
                  <td
                    className={`px-3 py-2.5 text-right tabular-nums font-semibold ${pctClass(
                      m.portfolioPct
                    )}`}
                  >
                    {formatPct(m.portfolioPct)}
                  </td>
                  <td className={`px-3 py-2.5 text-right tabular-nums ${pctClass(m.omx30Pct)}`}>
                    {formatPct(m.omx30Pct)}
                  </td>
                  <td className={`px-3 py-2.5 text-right tabular-nums ${pctClass(m.nasdaqPct)}`}>
                    {formatPct(m.nasdaqPct)}
                  </td>
                  <td
                    className={`px-3 py-2.5 text-right tabular-nums font-medium ${pctClass(
                      m.alphaVsOmx
                    )}`}
                  >
                    {formatPct(m.alphaVsOmx)}
                  </td>
                  <td className="px-4 py-2.5 text-right tabular-nums text-[#535B63] dark:text-[#9AA4B2]">
                    {m.winRatePct !== null ? `${m.winRatePct.toFixed(0)}%` : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
