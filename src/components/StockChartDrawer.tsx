import React, { useEffect, useMemo, useRef, useState } from 'react';
import { X, Loader2 } from 'lucide-react';
import type { StockHistoryPoint, StockHistorySeries } from '../types';
import { api } from '../utils/api';
import { formatNum, formatPct } from '../utils/calculations';

export interface StockChartTarget {
  symbol: string;
  name?: string;
  exchange?: string | null;
  category?: 'Portfolio' | 'Watchlist';
  currency?: string;
  livePrice?: number | null;
  changePct?: number | null;
  marketCap?: number | null;
}

interface StockChartDrawerProps {
  target: StockChartTarget | null;
  onClose: () => void;
}

type DrawerTimeframe = '1M' | '3M' | '6M' | 'YTD' | '1Y' | '2Y';
const TIMEFRAMES: DrawerTimeframe[] = ['1M', '3M', '6M', 'YTD', '1Y', '2Y'];

// Client-side session cache (5 min TTL)
const historyCache = new Map<string, { ts: number; data: StockHistorySeries }>();
const CACHE_TTL_MS = 5 * 60 * 1000;

async function loadHistory(symbol: string): Promise<StockHistorySeries> {
  const key = symbol.toUpperCase();
  const hit = historyCache.get(key);
  if (hit && Date.now() - hit.ts < CACHE_TTL_MS) {
    return hit.data;
  }
  const res = await api.fetchStockHistory(key, '2y');
  if (!res.ok || !res.data?.points?.length) {
    throw new Error(`No history available for ${key}`);
  }
  historyCache.set(key, { ts: Date.now(), data: res.data });
  return res.data;
}

function formatPriceByCurrency(val: number | null | undefined, currency: string): string {
  if (val === null || val === undefined || Number.isNaN(val)) return '—';
  const cur = (currency || 'USD').toUpperCase();
  if (cur === 'USD') return `$${formatNum(val, 2)}`;
  if (cur === 'EUR') return `€${formatNum(val, 2)}`;
  if (cur === 'SEK') return `${formatNum(val, 2)} kr`;
  return `${formatNum(val, 2)} ${cur}`;
}

function formatAxisDate(iso: string, showYear: boolean): string {
  if (!iso) return '';
  const d = new Date(`${iso}T12:00:00Z`);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-US', {
    month: 'short',
    day: showYear ? undefined : 'numeric',
    year: showYear ? '2-digit' : undefined,
    timeZone: 'UTC',
  });
}

function formatFullDate(iso: string): string {
  if (!iso) return '';
  const d = new Date(`${iso}T12:00:00Z`);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

function computeSmaArray(points: StockHistoryPoint[], period: number): Array<number | null> {
  const out: Array<number | null> = new Array(points.length).fill(null);
  let sum = 0;
  for (let i = 0; i < points.length; i++) {
    sum += points[i].close;
    if (i >= period) {
      sum -= points[i - period].close;
    }
    if (i >= period - 1) {
      out[i] = Number((sum / period).toFixed(2));
    }
  }
  return out;
}

function sliceByTimeframe(
  points: StockHistoryPoint[],
  timeframe: DrawerTimeframe
): { startIdx: number; slice: StockHistoryPoint[] } {
  if (!points || points.length < 2) return { startIdx: 0, slice: points || [] };
  if (timeframe === '2Y') return { startIdx: 0, slice: points };

  const lastDate = new Date(`${points[points.length - 1].date}T12:00:00Z`);

  if (timeframe === 'YTD') {
    const year = points[points.length - 1].date.slice(0, 4);
    let idx = points.findIndex((p) => p.date >= `${year}-01-01`);
    if (idx > 0) idx -= 1;
    if (idx < 0) idx = 0;
    return { startIdx: idx, slice: points.slice(idx) };
  }

  const cutoff = new Date(lastDate);
  if (timeframe === '1M') cutoff.setUTCMonth(cutoff.getUTCMonth() - 1);
  else if (timeframe === '3M') cutoff.setUTCMonth(cutoff.getUTCMonth() - 3);
  else if (timeframe === '6M') cutoff.setUTCMonth(cutoff.getUTCMonth() - 6);
  else if (timeframe === '1Y') cutoff.setUTCFullYear(cutoff.getUTCFullYear() - 1);
  const cutoffIso = cutoff.toISOString().slice(0, 10);

  let idx = points.findIndex((p) => p.date >= cutoffIso);
  if (idx < 0) idx = 0;
  if (points.length - idx < 2) idx = Math.max(0, points.length - 2);
  return { startIdx: idx, slice: points.slice(idx) };
}

function alignComparisonSeries(
  primarySlice: StockHistoryPoint[],
  spPoints: StockHistoryPoint[]
): number[] | null {
  if (!primarySlice.length || !spPoints.length) return null;
  const spByDate = new Map(spPoints.map((p) => [p.date, p.close]));
  const aligned: number[] = [];
  let lastKnown: number | null = null;

  const firstDate = primarySlice[0].date;
  for (let i = spPoints.length - 1; i >= 0; i--) {
    if (spPoints[i].date <= firstDate) {
      lastKnown = spPoints[i].close;
      break;
    }
  }
  if (lastKnown === null) lastKnown = spPoints[0].close;

  for (const pt of primarySlice) {
    if (spByDate.has(pt.date)) {
      lastKnown = spByDate.get(pt.date)!;
    }
    aligned.push(lastKnown);
  }
  return aligned;
}

function dirTextClass(val: number | null | undefined): string {
  if (val === null || val === undefined || val === 0) return 'text-[#535B63] dark:text-[#9AA4B2]';
  return val > 0 ? 'text-[#0D7A5F] dark:text-[#34D399]' : 'text-[#C23B2B] dark:text-[#F87171]';
}

function deltaPillClass(val: number | null | undefined): string {
  if (val === null || val === undefined || val === 0) {
    return 'bg-[#F1EFE9] dark:bg-[#232834] text-[#535B63] dark:text-[#9AA4B2]';
  }
  return val > 0
    ? 'bg-[#0D7A5F]/12 dark:bg-[#34D399]/15 text-[#0D7A5F] dark:text-[#34D399]'
    : 'bg-[#C23B2B]/12 dark:bg-[#F87171]/15 text-[#C23B2B] dark:text-[#F87171]';
}

export const StockChartDrawer: React.FC<StockChartDrawerProps> = ({ target, onClose }) => {
  const [timeframe, setTimeframe] = useState<DrawerTimeframe>('6M');
  const [showSma50, setShowSma50] = useState(true);
  const [showSma200, setShowSma200] = useState(true);
  const [compareSp, setCompareSp] = useState(false);

  const [series, setSeries] = useState<StockHistorySeries | null>(null);
  const [spSeries, setSpSeries] = useState<StockHistorySeries | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const svgRef = useRef<SVGSVGElement | null>(null);
  const open = target !== null;
  const symbol = target?.symbol?.toUpperCase() || '';
  const isSp500 = symbol === '^GSPC';

  // Close on Escape & lock scroll while open
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    document.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener('keydown', onKey);
    };
  }, [open, onClose]);

  // Fetch 2Y daily history when target symbol changes
  useEffect(() => {
    if (!symbol) return;
    let cancelled = false;
    setHoverIdx(null);
    setError(null);

    const cachedPrimary = historyCache.get(symbol);
    if (cachedPrimary && Date.now() - cachedPrimary.ts < CACHE_TTL_MS) {
      setSeries(cachedPrimary.data);
      setLoading(false);
    } else {
      setSeries(null);
      setLoading(true);
    }

    const tasks: Promise<void>[] = [];
    tasks.push(
      loadHistory(symbol)
        .then((data) => {
          if (!cancelled) setSeries(data);
        })
        .catch((err) => {
          if (!cancelled) {
            setError(err instanceof Error ? err.message : 'Failed to load price history.');
          }
        })
    );

    if (compareSp && !isSp500 && !spSeries) {
      tasks.push(
        loadHistory('^GSPC')
          .then((data) => {
            if (!cancelled) setSpSeries(data);
          })
          .catch(() => {
            // ignore S&P fetch error, chart falls back gracefully
          })
      );
    }

    Promise.all(tasks).finally(() => {
      if (!cancelled) setLoading(false);
    });

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [symbol]);

  // Fetch S&P 500 on demand when user toggles compareSp
  useEffect(() => {
    if (!open || !compareSp || isSp500 || spSeries) return;
    let cancelled = false;
    setLoading(true);
    loadHistory('^GSPC')
      .then((data) => {
        if (!cancelled) setSpSeries(data);
      })
      .catch(() => {
        // ignore
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [open, compareSp, isSp500, spSeries]);

  const currency = (series?.currency || target?.currency || 'USD').toUpperCase();
  const displayName = target?.name || series?.name || symbol;
  const price = series?.price ?? target?.livePrice ?? null;
  const dayPct = series?.change1DPct ?? target?.changePct ?? null;

  // Computed chart geometry & stats
  const chartData = useMemo(() => {
    const fullPoints = series?.points || [];
    if (fullPoints.length < 2) return null;

    const sma50Full = computeSmaArray(fullPoints, 50);
    const sma200Full = computeSmaArray(fullPoints, 200);
    const { startIdx, slice } = sliceByTimeframe(fullPoints, timeframe);
    const sma50Slice = sma50Full.slice(startIdx);
    const sma200Slice = sma200Full.slice(startIdx);

    const firstClose = slice[0].close;
    const lastClose = slice[slice.length - 1].close;
    const periodPct = firstClose ? ((lastClose - firstClose) / firstClose) * 100 : 0;

    const compareActive = compareSp && !isSp500 && (spSeries?.points?.length ?? 0) >= 2;
    let primaryVals = slice.map((p) => p.close);
    let spPctVals: number[] | null = null;
    let alphaVsSp: number | null = null;

    if (compareActive && spSeries) {
      const alignedSp = alignComparisonSeries(slice, spSeries.points);
      if (alignedSp && alignedSp[0]) {
        const spBase = alignedSp[0];
        primaryVals = slice.map((p) => ((p.close - firstClose) / firstClose) * 100);
        spPctVals = alignedSp.map((v) => ((v - spBase) / spBase) * 100);
        alphaVsSp = periodPct - spPctVals[spPctVals.length - 1];
      }
    }

    // SVG dimensions (matching Stocks Dashboard)
    const W = 620;
    const H = 290;
    const pad = { top: 18, right: 68, bottom: 28, left: 12 };
    const plotW = W - pad.left - pad.right;
    const plotH = H - pad.top - pad.bottom;

    const allYValues: number[] = [...primaryVals];
    if (compareActive && spPctVals) {
      allYValues.push(...spPctVals, 0);
    } else {
      if (showSma50) sma50Slice.forEach((v) => v !== null && allYValues.push(v));
      if (showSma200) sma200Slice.forEach((v) => v !== null && allYValues.push(v));
    }

    let minY = Math.min(...allYValues);
    let maxY = Math.max(...allYValues);
    const rawSpan = maxY - minY || Math.abs(maxY) * 0.05 || 1;
    minY -= rawSpan * 0.08;
    maxY += rawSpan * 0.08;
    const spanY = maxY - minY || 1;

    const xFor = (i: number) => pad.left + (i / Math.max(1, slice.length - 1)) * plotW;
    const yFor = (val: number) => pad.top + (1 - (val - minY) / spanY) * plotH;

    const buildPath = (vals: Array<number | null>) => {
      let d = '';
      let drawing = false;
      for (let i = 0; i < vals.length; i++) {
        const v = vals[i];
        if (v === null || Number.isNaN(v)) {
          drawing = false;
          continue;
        }
        d += `${drawing ? 'L' : 'M'}${xFor(i).toFixed(1)},${yFor(v).toFixed(1)} `;
        drawing = true;
      }
      return d.trim();
    };

    const mainLine = buildPath(primaryVals);
    const mainArea = `${mainLine} L${xFor(slice.length - 1).toFixed(1)},${(pad.top + plotH).toFixed(
      1
    )} L${pad.left},${(pad.top + plotH).toFixed(1)} Z`;

    const isPositive = periodPct >= 0;
    const mainStroke = isPositive ? '#22c55e' : '#ef4444';

    const yTicks = Array.from({ length: 5 }, (_, t) => {
      const frac = t / 4;
      const val = maxY - frac * spanY;
      const y = pad.top + frac * plotH;
      const label = compareActive
        ? `${val > 0 ? '+' : ''}${val.toFixed(1)}%`
        : formatPriceByCurrency(val, currency);
      return { y, label };
    });

    const refVal = compareActive ? 0 : primaryVals[0];
    const refY = yFor(refVal);
    const showRefLine = refY >= pad.top && refY <= pad.top + plotH;

    const showYear = timeframe === '1Y' || timeframe === '2Y';
    const xTickCount = Math.min(5, slice.length);
    const xTicks = Array.from({ length: xTickCount }, (_, k) => {
      const idx = Math.round((k / Math.max(1, xTickCount - 1)) * (slice.length - 1));
      const anchor = k === 0 ? 'start' : k === xTickCount - 1 ? 'end' : 'middle';
      return {
        x: xFor(idx),
        anchor: anchor as 'start' | 'middle' | 'end',
        label: formatAxisDate(slice[idx].date, showYear),
      };
    });

    const sma50Path = !compareActive && showSma50 ? buildPath(sma50Slice) : '';
    const sma200Path = !compareActive && showSma200 ? buildPath(sma200Slice) : '';
    const spPath = compareActive && spPctVals ? buildPath(spPctVals) : '';

    // 52-Week High / Low
    const lastYearPts = fullPoints.slice(-252);
    let high52 = series?.fiftyTwoWeekHigh ?? null;
    let low52 = series?.fiftyTwoWeekLow ?? null;
    if ((high52 === null || low52 === null) && lastYearPts.length >= 2) {
      high52 = high52 ?? Math.max(...lastYearPts.map((p) => p.high ?? p.close));
      low52 = low52 ?? Math.min(...lastYearPts.map((p) => p.low ?? p.close));
    }

    const pHigh = Math.max(...slice.map((p) => p.high ?? p.close));
    const pLow = Math.min(...slice.map((p) => p.low ?? p.close));
    const latestSma50 = sma50Full[sma50Full.length - 1];
    const latestSma200 = sma200Full[sma200Full.length - 1];

    return {
      W,
      H,
      pad,
      plotW,
      plotH,
      slice,
      firstClose,
      periodPct,
      alphaVsSp,
      compareActive,
      primaryVals,
      spPctVals,
      sma50Slice,
      sma200Slice,
      mainLine,
      mainArea,
      mainStroke,
      sma50Path,
      sma200Path,
      spPath,
      yTicks,
      xTicks,
      refY,
      showRefLine,
      lastX: xFor(slice.length - 1),
      lastY: yFor(primaryVals[primaryVals.length - 1]),
      xFor,
      yFor,
      high52,
      low52,
      pHigh,
      pLow,
      latestSma50,
      latestSma200,
    };
  }, [series, spSeries, timeframe, showSma50, showSma200, compareSp, isSp500, currency]);

  if (!open) return null;

  const updateCrosshair = (clientX: number) => {
    if (!svgRef.current || !chartData) return;
    const rect = svgRef.current.getBoundingClientRect();
    if (!rect.width) return;
    const svgX = ((clientX - rect.left) / rect.width) * chartData.W;
    const clampedX = Math.max(
      chartData.pad.left,
      Math.min(chartData.pad.left + chartData.plotW, svgX)
    );
    const ratio = (clampedX - chartData.pad.left) / chartData.plotW;
    const idx = Math.max(
      0,
      Math.min(chartData.slice.length - 1, Math.round(ratio * (chartData.slice.length - 1)))
    );
    setHoverIdx(idx);
  };

  const hoveredPoint =
    chartData && hoverIdx !== null ? chartData.slice[hoverIdx] : null;
  const hoveredX =
    chartData && hoverIdx !== null ? chartData.xFor(hoverIdx) : 0;
  const hoveredY =
    chartData && hoverIdx !== null ? chartData.yFor(chartData.primaryVals[hoverIdx]) : 0;
  const hoveredSpY =
    chartData && hoverIdx !== null && chartData.compareActive && chartData.spPctVals
      ? chartData.yFor(chartData.spPctVals[hoverIdx])
      : null;

  const range52Valid =
    chartData &&
    chartData.high52 !== null &&
    chartData.low52 !== null &&
    price !== null &&
    chartData.high52 > chartData.low52;
  const range52PosPct = range52Valid
    ? Math.max(
        0,
        Math.min(100, ((price! - chartData!.low52!) / (chartData!.high52! - chartData!.low52!)) * 100)
      )
    : 0;
  const drawdownPct = range52Valid
    ? ((price! - chartData!.high52!) / chartData!.high52!) * 100
    : null;

  const diffSma50 =
    chartData?.latestSma50 && price !== null
      ? ((price - chartData.latestSma50) / chartData.latestSma50) * 100
      : null;
  const diffSma200 =
    chartData?.latestSma200 && price !== null
      ? ((price - chartData.latestSma200) / chartData.latestSma200) * 100
      : null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true" aria-label={`${symbol} chart`}>
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/45 dark:bg-black/65 backdrop-blur-[2px] transition-opacity"
        onClick={onClose}
      />

      {/* Slide-over Panel */}
      <aside className="relative z-10 w-full max-w-[680px] h-full bg-white dark:bg-[#11141B] border-l border-[#E4E1D8] dark:border-[#252B37] shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 border-b border-[#E4E1D8] dark:border-[#232834] bg-[#FAF9F6] dark:bg-[#151922] flex items-start justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <div className="flex items-center gap-2 mb-1">
              <span className="font-mono-num text-xs font-semibold px-2 py-0.5 rounded bg-[#14171A] dark:bg-[#232A38] text-white dark:text-[#ECEFF4]">
                {symbol}
              </span>
              {target?.category && (
                <span className="text-[11px] font-medium px-2 py-0.5 rounded bg-[#F1EFE9] dark:bg-[#1D222E] text-[#535B63] dark:text-[#9AA4B2]">
                  {target.category}
                </span>
              )}
              {(series?.exchange || target?.exchange) && (
                <span className="text-[11px] font-medium px-2 py-0.5 rounded bg-[#F1EFE9] dark:bg-[#1D222E] text-[#535B63] dark:text-[#9AA4B2]">
                  {series?.exchange || target?.exchange}
                </span>
              )}
              <span className="text-[11px] font-mono-num text-[#7C848D] dark:text-[#727C8A]">
                {currency}
              </span>
            </div>
            <h2 className="text-base font-semibold text-[#14171A] dark:text-[#ECEFF4] truncate">
              {displayName}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-md border border-[#E4E1D8] dark:border-[#2A303E] bg-white dark:bg-[#1B202B] text-[#535B63] dark:text-[#9AA4B2] hover:text-[#14171A] dark:hover:text-[#ECEFF4] cursor-pointer"
            title="Close (Esc)"
            aria-label="Close chart drawer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
          {/* Price & Period Return Header */}
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div className="flex items-baseline gap-2.5">
              <span className="text-2xl font-bold font-mono-num text-[#14171A] dark:text-[#ECEFF4]">
                {formatPriceByCurrency(price, currency)}
              </span>
              <span
                className={`text-xs font-semibold font-mono-num px-2 py-0.5 rounded-full ${deltaPillClass(
                  dayPct
                )}`}
              >
                1D {formatPct(dayPct)}
              </span>
            </div>

            {chartData && (
              <div className="text-right">
                <div className="text-[10px] uppercase tracking-wider font-medium text-[#7C848D] dark:text-[#727C8A]">
                  {chartData.compareActive && chartData.alphaVsSp !== null
                    ? `${timeframe} Alpha vs S&P`
                    : `${timeframe} Return`}
                </div>
                <div
                  className={`text-sm font-semibold font-mono-num ${dirTextClass(
                    chartData.compareActive && chartData.alphaVsSp !== null
                      ? chartData.alphaVsSp
                      : chartData.periodPct
                  )}`}
                >
                  {formatPct(
                    chartData.compareActive && chartData.alphaVsSp !== null
                      ? chartData.alphaVsSp
                      : chartData.periodPct
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Controls: Timeframe pills + Overlay toggles */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div
              className="inline-flex items-center gap-1 p-1 rounded-lg bg-[#F1EFE9] dark:bg-[#191E28] border border-[#E4E1D8] dark:border-[#262C39]"
              role="tablist"
              aria-label="Chart timeframe"
            >
              {TIMEFRAMES.map((tf) => (
                <button
                  key={tf}
                  type="button"
                  onClick={() => {
                    setTimeframe(tf);
                    setHoverIdx(null);
                  }}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-semibold font-mono-num transition-colors cursor-pointer ${
                    timeframe === tf
                      ? 'bg-[#14171A] text-white dark:bg-[#ECEFF4] dark:text-[#0F1115]'
                      : 'text-[#535B63] dark:text-[#9AA4B2] hover:text-[#14171A] dark:hover:text-[#ECEFF4]'
                  }`}
                >
                  {tf}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Chart overlays">
              <button
                type="button"
                disabled={compareSp}
                aria-pressed={showSma50 && !compareSp}
                onClick={() => setShowSma50((v) => !v)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-medium border transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                  showSma50 && !compareSp
                    ? 'bg-[#F59E0B]/12 border-[#F59E0B]/40 text-[#92400E] dark:text-[#FBBF24]'
                    : 'bg-white dark:bg-[#191E28] border-[#E4E1D8] dark:border-[#282E3C] text-[#535B63] dark:text-[#9AA4B2]'
                }`}
              >
                <span className="w-2 h-2 rounded-full bg-[#f59e0b]" />
                SMA 50
              </button>

              <button
                type="button"
                disabled={compareSp}
                aria-pressed={showSma200 && !compareSp}
                onClick={() => setShowSma200((v) => !v)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-medium border transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                  showSma200 && !compareSp
                    ? 'bg-[#A855F7]/12 border-[#A855F7]/40 text-[#6B21A8] dark:text-[#C084FC]'
                    : 'bg-white dark:bg-[#191E28] border-[#E4E1D8] dark:border-[#282E3C] text-[#535B63] dark:text-[#9AA4B2]'
                }`}
              >
                <span className="w-2 h-2 rounded-full bg-[#a855f7]" />
                SMA 200
              </button>

              {!isSp500 && (
                <button
                  type="button"
                  aria-pressed={compareSp}
                  onClick={() => setCompareSp((v) => !v)}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-medium border transition-colors cursor-pointer ${
                    compareSp
                      ? 'bg-[#38BDF8]/15 border-[#38BDF8]/45 text-[#0369A1] dark:text-[#38BDF8]'
                      : 'bg-white dark:bg-[#191E28] border-[#E4E1D8] dark:border-[#282E3C] text-[#535B63] dark:text-[#9AA4B2]'
                  }`}
                >
                  <span className="w-2 h-2 rounded-full bg-[#38bdf8]" />
                  vs S&amp;P 500
                </button>
              )}
            </div>
          </div>

          {/* Hover Readout Bar */}
          <div className="min-h-[34px] px-3 py-1.5 rounded-md bg-[#F7F6F2] dark:bg-[#171B24] border border-[#E4E1D8] dark:border-[#252B37] text-[11px] font-mono-num flex flex-wrap items-center gap-x-3.5 gap-y-1 text-[#535B63] dark:text-[#9AA4B2]">
            {hoveredPoint && chartData && hoverIdx !== null ? (
              <>
                <span className="font-semibold text-[#14171A] dark:text-[#ECEFF4]">
                  {formatFullDate(hoveredPoint.date)}
                </span>
                {chartData.compareActive && chartData.spPctVals ? (
                  <>
                    <span className="inline-flex items-center gap-1.5">
                      <span
                        className="w-2 h-2 rounded-full"
                        style={{ background: chartData.mainStroke }}
                      />
                      {symbol}:{' '}
                      <strong className={dirTextClass(chartData.primaryVals[hoverIdx])}>
                        {formatPct(chartData.primaryVals[hoverIdx])}
                      </strong>{' '}
                      ({formatPriceByCurrency(hoveredPoint.close, currency)})
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-[#38bdf8]" />
                      S&amp;P 500:{' '}
                      <strong className={dirTextClass(chartData.spPctVals[hoverIdx])}>
                        {formatPct(chartData.spPctVals[hoverIdx])}
                      </strong>
                    </span>
                    <span>
                      Spread:{' '}
                      <strong
                        className={dirTextClass(
                          chartData.primaryVals[hoverIdx] - chartData.spPctVals[hoverIdx]
                        )}
                      >
                        {formatPct(chartData.primaryVals[hoverIdx] - chartData.spPctVals[hoverIdx])}
                      </strong>
                    </span>
                  </>
                ) : (
                  <>
                    <span className="inline-flex items-center gap-1.5">
                      <span
                        className="w-2 h-2 rounded-full"
                        style={{ background: chartData.mainStroke }}
                      />
                      Close:{' '}
                      <strong className="text-[#14171A] dark:text-[#ECEFF4]">
                        {formatPriceByCurrency(hoveredPoint.close, currency)}
                      </strong>{' '}
                      <span
                        className={dirTextClass(
                          chartData.firstClose
                            ? ((hoveredPoint.close - chartData.firstClose) / chartData.firstClose) *
                                100
                            : 0
                        )}
                      >
                        (
                        {formatPct(
                          chartData.firstClose
                            ? ((hoveredPoint.close - chartData.firstClose) / chartData.firstClose) *
                                100
                            : 0
                        )}
                        )
                      </span>
                    </span>
                    {showSma50 && chartData.sma50Slice[hoverIdx] !== null && (
                      <span className="inline-flex items-center gap-1.5">
                        <span className="w-2 h-2 rounded-full bg-[#f59e0b]" />
                        SMA50:{' '}
                        <strong className="text-[#14171A] dark:text-[#ECEFF4]">
                          {formatPriceByCurrency(chartData.sma50Slice[hoverIdx], currency)}
                        </strong>
                      </span>
                    )}
                    {showSma200 && chartData.sma200Slice[hoverIdx] !== null && (
                      <span className="inline-flex items-center gap-1.5">
                        <span className="w-2 h-2 rounded-full bg-[#a855f7]" />
                        SMA200:{' '}
                        <strong className="text-[#14171A] dark:text-[#ECEFF4]">
                          {formatPriceByCurrency(chartData.sma200Slice[hoverIdx], currency)}
                        </strong>
                      </span>
                    )}
                  </>
                )}
              </>
            ) : (
              <span className="text-[#7C848D] dark:text-[#727C8A]">
                Hover or drag across chart to inspect daily prices, SMAs &amp; relative performance
              </span>
            )}
          </div>

          {/* Interactive SVG Chart Stage */}
          <div className="relative rounded-lg border border-[#E4E1D8] dark:border-[#252B37] bg-[#FDFCFA] dark:bg-[#0C0F15] p-2 min-h-[290px] flex items-center justify-center">
            {loading && (
              <div className="absolute inset-0 z-10 flex items-center justify-center gap-2 bg-white/75 dark:bg-[#0C0F15]/80 rounded-lg text-xs text-[#535B63] dark:text-[#9AA4B2]">
                <Loader2 className="w-4 h-4 animate-spin text-[#0D7A5F] dark:text-[#34D399]" />
                <span>Loading 2Y daily history…</span>
              </div>
            )}

            {error && !chartData ? (
              <div className="text-xs text-[#C23B2B] dark:text-[#F87171] py-16 text-center px-4">
                {error}
              </div>
            ) : chartData ? (
              <svg
                ref={svgRef}
                className="w-full h-[290px] select-none touch-none"
                viewBox={`0 0 ${chartData.W} ${chartData.H}`}
                preserveAspectRatio="none"
                role="img"
                aria-label={`${symbol} price chart`}
              >
                <defs>
                  <linearGradient id="stockDrawerAreaGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop
                      offset="0%"
                      stopColor={chartData.mainStroke}
                      stopOpacity={chartData.compareActive ? 0.14 : 0.24}
                    />
                    <stop offset="100%" stopColor={chartData.mainStroke} stopOpacity={0} />
                  </linearGradient>
                </defs>

                {/* Y-axis gridlines & labels */}
                {chartData.yTicks.map((tick, idx) => (
                  <g key={idx}>
                    <line
                      x1={chartData.pad.left}
                      y1={tick.y}
                      x2={chartData.W - chartData.pad.right}
                      y2={tick.y}
                      className="stroke-[#E4E1D8] dark:stroke-white/[0.06]"
                      strokeWidth={1}
                    />
                    <text
                      x={chartData.W - chartData.pad.right + 8}
                      y={tick.y + 3.5}
                      className="fill-[#7C848D] dark:fill-[#64748b]"
                      fontFamily="JetBrains Mono, ui-monospace, monospace"
                      fontSize="10.5"
                    >
                      {tick.label}
                    </text>
                  </g>
                ))}

                {/* Reference baseline */}
                {chartData.showRefLine && (
                  <line
                    x1={chartData.pad.left}
                    y1={chartData.refY}
                    x2={chartData.W - chartData.pad.right}
                    y2={chartData.refY}
                    stroke="rgba(148,163,184,0.38)"
                    strokeWidth={1}
                    strokeDasharray="4 4"
                  />
                )}

                {/* X-axis date labels */}
                {chartData.xTicks.map((tick, idx) => (
                  <text
                    key={idx}
                    x={tick.x}
                    y={chartData.H - 7}
                    textAnchor={tick.anchor}
                    className="fill-[#7C848D] dark:fill-[#64748b]"
                    fontFamily="JetBrains Mono, ui-monospace, monospace"
                    fontSize="10.5"
                  >
                    {tick.label}
                  </text>
                ))}

                {/* Area fill */}
                <path d={chartData.mainArea} fill="url(#stockDrawerAreaGrad)" />

                {/* SMA 200 */}
                {chartData.sma200Path && (
                  <path
                    d={chartData.sma200Path}
                    fill="none"
                    stroke="#a855f7"
                    strokeWidth={1.4}
                    strokeDasharray="4 3"
                    opacity={0.9}
                  />
                )}

                {/* SMA 50 */}
                {chartData.sma50Path && (
                  <path
                    d={chartData.sma50Path}
                    fill="none"
                    stroke="#f59e0b"
                    strokeWidth={1.5}
                    strokeDasharray="3 2"
                    opacity={0.92}
                  />
                )}

                {/* S&P 500 comparison */}
                {chartData.spPath && (
                  <path
                    d={chartData.spPath}
                    fill="none"
                    stroke="#38bdf8"
                    strokeWidth={1.7}
                    strokeLinejoin="round"
                    strokeLinecap="round"
                    opacity={0.95}
                  />
                )}

                {/* Main price / return line */}
                <path
                  d={chartData.mainLine}
                  fill="none"
                  stroke={chartData.mainStroke}
                  strokeWidth={2.1}
                  strokeLinejoin="round"
                  strokeLinecap="round"
                />

                {/* Latest point dot */}
                <circle cx={chartData.lastX} cy={chartData.lastY} r={3.4} fill={chartData.mainStroke} />

                {/* Interactive Crosshair */}
                {hoverIdx !== null && (
                  <g style={{ pointerEvents: 'none' }}>
                    <line
                      x1={hoveredX}
                      y1={chartData.pad.top}
                      x2={hoveredX}
                      y2={chartData.pad.top + chartData.plotH}
                      className="stroke-[#14171A]/30 dark:stroke-[#f1f5f9]/35"
                      strokeWidth={1}
                      strokeDasharray="3 3"
                    />
                    <line
                      x1={chartData.pad.left}
                      y1={hoveredY}
                      x2={chartData.W - chartData.pad.right}
                      y2={hoveredY}
                      className="stroke-[#14171A]/20 dark:stroke-[#f1f5f9]/20"
                      strokeWidth={1}
                      strokeDasharray="3 3"
                    />
                    {hoveredSpY !== null && (
                      <circle
                        cx={hoveredX}
                        cy={hoveredSpY}
                        r={4}
                        fill="#38bdf8"
                        className="stroke-white dark:stroke-[#0C0F15]"
                        strokeWidth={1.8}
                      />
                    )}
                    <circle
                      cx={hoveredX}
                      cy={hoveredY}
                      r={4.5}
                      fill={chartData.mainStroke}
                      className="stroke-white dark:stroke-[#0C0F15]"
                      strokeWidth={2}
                    />
                  </g>
                )}

                {/* Pointer Hit Area */}
                <rect
                  x={chartData.pad.left}
                  y={chartData.pad.top}
                  width={chartData.plotW}
                  height={chartData.plotH}
                  fill="transparent"
                  className="cursor-crosshair"
                  onPointerMove={(e) => updateCrosshair(e.clientX)}
                  onPointerDown={(e) => {
                    e.currentTarget.setPointerCapture?.(e.pointerId);
                    updateCrosshair(e.clientX);
                  }}
                  onPointerLeave={() => setHoverIdx(null)}
                />
              </svg>
            ) : (
              !loading && (
                <div className="text-xs text-[#7C848D] dark:text-[#727C8A] py-16">
                  Not enough historical points to chart {symbol}.
                </div>
              )
            )}
          </div>

          {/* 52-Week Range Bar */}
          {range52Valid && chartData && (
            <section className="rounded-lg border border-[#E4E1D8] dark:border-[#252B37] bg-[#FAF9F6] dark:bg-[#151922] p-3.5 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-[#14171A] dark:text-[#ECEFF4]">
                  52-Week Range
                </span>
                <span
                  className={`font-mono-num font-medium ${
                    drawdownPct !== null && drawdownPct >= -0.25
                      ? 'text-[#0D7A5F] dark:text-[#34D399]'
                      : drawdownPct !== null && drawdownPct < -10
                      ? 'text-[#C23B2B] dark:text-[#F87171]'
                      : 'text-[#535B63] dark:text-[#9AA4B2]'
                  }`}
                >
                  {drawdownPct !== null && drawdownPct >= -0.25
                    ? 'At 52W High'
                    : drawdownPct !== null
                    ? `${drawdownPct.toFixed(1)}% from 52W High`
                    : '—'}
                </span>
              </div>

              <div className="relative h-2 rounded-full bg-[#E4E1D8] dark:bg-[#252B37]">
                <div
                  className="absolute inset-y-0 left-0 rounded-full bg-gradient-to-r from-[#0D7A5F]/60 to-[#0D7A5F] dark:from-[#34D399]/50 dark:to-[#34D399]"
                  style={{ width: `${range52PosPct.toFixed(1)}%` }}
                />
                <div
                  className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-3.5 h-3.5 rounded-full bg-[#14171A] dark:bg-[#ECEFF4] border-2 border-white dark:border-[#151922] shadow"
                  style={{ left: `${range52PosPct.toFixed(1)}%` }}
                />
              </div>

              <div className="flex items-center justify-between text-[11px] font-mono-num text-[#7C848D] dark:text-[#727C8A]">
                <span>Low: {formatPriceByCurrency(chartData.low52, currency)}</span>
                <span>High: {formatPriceByCurrency(chartData.high52, currency)}</span>
              </div>
            </section>
          )}

          {/* Technical & Performance Stats Grid */}
          <section className="grid grid-cols-2 gap-2.5">
            <div className="rounded-lg border border-[#E4E1D8] dark:border-[#252B37] bg-[#FAF9F6] dark:bg-[#151922] px-3 py-2.5">
              <div className="text-[10px] uppercase tracking-wider font-medium text-[#7C848D] dark:text-[#727C8A]">
                Period High / Low
              </div>
              <div className="mt-0.5 text-xs font-semibold font-mono-num text-[#14171A] dark:text-[#ECEFF4]">
                {chartData
                  ? `${formatPriceByCurrency(chartData.pHigh, currency)} / ${formatPriceByCurrency(
                      chartData.pLow,
                      currency
                    )}`
                  : '—'}
              </div>
            </div>

            <div className="rounded-lg border border-[#E4E1D8] dark:border-[#252B37] bg-[#FAF9F6] dark:bg-[#151922] px-3 py-2.5">
              <div className="text-[10px] uppercase tracking-wider font-medium text-[#7C848D] dark:text-[#727C8A]">
                Day Range
              </div>
              <div className="mt-0.5 text-xs font-semibold font-mono-num text-[#14171A] dark:text-[#ECEFF4]">
                {series?.dayLow !== null &&
                series?.dayLow !== undefined &&
                series?.dayHigh !== null &&
                series?.dayHigh !== undefined
                  ? `${formatPriceByCurrency(series.dayLow, currency)} – ${formatPriceByCurrency(
                      series.dayHigh,
                      currency
                    )}`
                  : 'N/A'}
              </div>
            </div>

            <div className="rounded-lg border border-[#E4E1D8] dark:border-[#252B37] bg-[#FAF9F6] dark:bg-[#151922] px-3 py-2.5">
              <div className="text-[10px] uppercase tracking-wider font-medium text-[#7C848D] dark:text-[#727C8A]">
                50-Day SMA
              </div>
              <div className="mt-0.5 text-xs font-semibold font-mono-num text-[#14171A] dark:text-[#ECEFF4]">
                {chartData?.latestSma50 != null ? (
                  <>
                    {formatPriceByCurrency(chartData.latestSma50, currency)}{' '}
                    <span className={dirTextClass(diffSma50)}>({formatPct(diffSma50)})</span>
                  </>
                ) : (
                  <span className="text-[#7C848D] dark:text-[#727C8A]">Need 50D data</span>
                )}
              </div>
            </div>

            <div className="rounded-lg border border-[#E4E1D8] dark:border-[#252B37] bg-[#FAF9F6] dark:bg-[#151922] px-3 py-2.5">
              <div className="text-[10px] uppercase tracking-wider font-medium text-[#7C848D] dark:text-[#727C8A]">
                200-Day SMA
              </div>
              <div className="mt-0.5 text-xs font-semibold font-mono-num text-[#14171A] dark:text-[#ECEFF4]">
                {chartData?.latestSma200 != null ? (
                  <>
                    {formatPriceByCurrency(chartData.latestSma200, currency)}{' '}
                    <span className={dirTextClass(diffSma200)}>({formatPct(diffSma200)})</span>
                  </>
                ) : (
                  <span className="text-[#7C848D] dark:text-[#727C8A]">Need 200D data</span>
                )}
              </div>
            </div>
          </section>

          {/* Multi-Period Performance Strip */}
          <section className="grid grid-cols-4 gap-2">
            {[
              { label: '1W', val: series?.change1WPct },
              { label: '1M', val: series?.change1MPct },
              { label: 'YTD', val: series?.changeYTDPct },
              { label: '1Y', val: series?.change1YPct },
            ].map((item) => (
              <div
                key={item.label}
                className="rounded-lg border border-[#E4E1D8] dark:border-[#252B37] bg-[#FAF9F6] dark:bg-[#151922] px-3 py-2 text-center"
              >
                <div className="text-[10px] uppercase tracking-wider font-medium text-[#7C848D] dark:text-[#727C8A]">
                  {item.label}
                </div>
                <div className={`mt-0.5 text-xs font-semibold font-mono-num ${dirTextClass(item.val)}`}>
                  {formatPct(item.val)}
                </div>
              </div>
            ))}
          </section>
        </div>
      </aside>
    </div>
  );
};
