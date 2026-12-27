import type { ComputedEntry, JournalEntry, MonthlySummary, YearlySummary } from '../types';

const MONTH_SHORT = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];

export function getMonthLabel(dateStr: string): string {
  const [y, m] = dateStr.split('-');
  const idx = Number(m) - 1;
  if (!y || idx < 0 || idx > 11) return dateStr.slice(0, 7);
  return `${MONTH_SHORT[idx]} ${y}`;
}

function pctChange(curr: number | null, prev: number | null): number | null {
  if (curr === null || prev === null || prev === 0) return null;
  return ((curr - prev) / prev) * 100;
}

export function computeEntries(entries: JournalEntry[]): ComputedEntry[] {
  const sorted = [...entries].sort((a, b) => a.date.localeCompare(b.date));

  let basePortfolio: number | null = null;
  let baseOmx: number | null = null;
  let baseNasdaq: number | null = null;
  let baseGold: number | null = null;

  let prevPortfolio: number | null = null;
  let prevOmx: number | null = null;
  let prevUsdSek: number | null = null;
  let prevNasdaq: number | null = null;
  let prevGold: number | null = null;

  // Track cumulative TWR index for portfolio (handles cash flows accurately)
  let portfolioIndex = 100;

  return sorted.map((entry) => {
    const cf = entry.cashFlowKr ?? 0;

    let gainKr: number | null = null;
    let portfolioPct1d: number | null = null;

    if (entry.portfolioValue !== null && prevPortfolio !== null) {
      gainKr = entry.portfolioValue - prevPortfolio - cf;
      const denom = prevPortfolio + cf;
      if (denom > 0) {
        portfolioPct1d = (gainKr / denom) * 100;
        portfolioIndex = portfolioIndex * (1 + portfolioPct1d / 100);
      }
    }

    if (basePortfolio === null && entry.portfolioValue !== null && entry.portfolioValue > 0) {
      basePortfolio = entry.portfolioValue;
      portfolioIndex = 100;
    }
    if (baseOmx === null && entry.omx30 !== null && entry.omx30 > 0) baseOmx = entry.omx30;
    if (baseNasdaq === null && entry.nasdaq !== null && entry.nasdaq > 0) baseNasdaq = entry.nasdaq;
    if (baseGold === null && entry.gold !== null && entry.gold > 0) baseGold = entry.gold;

    const computed: ComputedEntry = {
      ...entry,
      monthKey: entry.date.slice(0, 7),
      monthLabel: getMonthLabel(entry.date),
      omx30Pct1d: pctChange(entry.omx30, prevOmx),
      portfolioPct1d,
      gainKr,
      usdSekPct1d: pctChange(entry.usdSek, prevUsdSek),
      nasdaqPct1d: pctChange(entry.nasdaq, prevNasdaq),
      goldPct1d: pctChange(entry.gold, prevGold),
      indexedPortfolio: basePortfolio !== null && entry.portfolioValue !== null ? Number(portfolioIndex.toFixed(2)) : null,
      indexedOmx30: baseOmx !== null && entry.omx30 !== null ? Number(((entry.omx30 / baseOmx) * 100).toFixed(2)) : null,
      indexedNasdaq: baseNasdaq !== null && entry.nasdaq !== null ? Number(((entry.nasdaq / baseNasdaq) * 100).toFixed(2)) : null,
      indexedGold: baseGold !== null && entry.gold !== null ? Number(((entry.gold / baseGold) * 100).toFixed(2)) : null,
    };

    if (entry.portfolioValue !== null) prevPortfolio = entry.portfolioValue;
    if (entry.omx30 !== null) prevOmx = entry.omx30;
    if (entry.usdSek !== null) prevUsdSek = entry.usdSek;
    if (entry.nasdaq !== null) prevNasdaq = entry.nasdaq;
    if (entry.gold !== null) prevGold = entry.gold;

    return computed;
  });
}

export function computeMonthlySummaries(computed: ComputedEntry[]): MonthlySummary[] {
  const byMonth = new Map<string, ComputedEntry[]>();
  for (const row of computed) {
    const list = byMonth.get(row.monthKey) || [];
    list.push(row);
    byMonth.set(row.monthKey, list);
  }

  const firstNonNull = (
    rows: ComputedEntry[],
    field: 'portfolioValue' | 'omx30' | 'nasdaq'
  ): number | null => {
    for (const r of rows) {
      if (r[field] !== null) return r[field];
    }
    return null;
  };

  const lastNonNull = (
    rows: ComputedEntry[],
    field: 'portfolioValue' | 'omx30' | 'nasdaq'
  ): number | null => {
    for (let i = rows.length - 1; i >= 0; i--) {
      if (rows[i][field] !== null) return rows[i][field];
    }
    return null;
  };

  const summaries: MonthlySummary[] = [];
  let prevEndPortfolio: number | null = null;
  let prevEndOmx: number | null = null;
  let prevEndNasdaq: number | null = null;

  for (const [monthKey, rows] of byMonth.entries()) {
    const first = rows[0];

    const startPortfolio = prevEndPortfolio ?? firstNonNull(rows, 'portfolioValue');
    const endPortfolio = lastNonNull(rows, 'portfolioValue');

    const startOmx = prevEndOmx ?? firstNonNull(rows, 'omx30');
    const endOmx = lastNonNull(rows, 'omx30');

    const startNasdaq = prevEndNasdaq ?? firstNonNull(rows, 'nasdaq');
    const endNasdaq = lastNonNull(rows, 'nasdaq');

    const gainKr = rows.reduce((sum, r) => sum + (r.gainKr ?? 0), 0);

    // Compound daily portfolio returns in the month
    const dailyReturns = rows
      .map((r) => r.portfolioPct1d)
      .filter((v): v is number => v !== null);

    let portfolioPct: number | null = null;
    if (dailyReturns.length > 0) {
      const compounded = dailyReturns.reduce((acc, pct) => acc * (1 + pct / 100), 1);
      portfolioPct = (compounded - 1) * 100;
    }

    const omx30Pct = pctChange(endOmx, startOmx);
    const nasdaqPct = pctChange(endNasdaq, startNasdaq);
    const alphaVsOmx =
      portfolioPct !== null && omx30Pct !== null ? portfolioPct - omx30Pct : null;

    const winDays = dailyReturns.filter((r) => r > 0).length;
    const winRatePct = dailyReturns.length > 0 ? (winDays / dailyReturns.length) * 100 : null;

    summaries.push({
      monthKey,
      monthLabel: first.monthLabel,
      tradingDays: rows.length,
      startPortfolio,
      endPortfolio,
      gainKr,
      portfolioPct,
      omx30Pct,
      nasdaqPct,
      alphaVsOmx,
      winRatePct,
    });

    if (endPortfolio !== null) prevEndPortfolio = endPortfolio;
    if (endOmx !== null) prevEndOmx = endOmx;
    if (endNasdaq !== null) prevEndNasdaq = endNasdaq;
  }

  return summaries.reverse();
}

export function computeYearlySummaries(entries: ComputedEntry[]): YearlySummary[] {
  const byYear = new Map<string, ComputedEntry[]>();
  for (const e of entries) {
    const year = e.date.slice(0, 4);
    const list = byYear.get(year) || [];
    list.push(e);
    byYear.set(year, list);
  }

  const firstNonNull = (
    rows: ComputedEntry[],
    field: 'portfolioValue' | 'omx30' | 'nasdaq' | 'gold'
  ): number | null => {
    for (const r of rows) {
      if (r[field] !== null) return r[field];
    }
    return null;
  };

  const lastNonNull = (
    rows: ComputedEntry[],
    field: 'portfolioValue' | 'omx30' | 'nasdaq' | 'gold'
  ): number | null => {
    for (let i = rows.length - 1; i >= 0; i--) {
      if (rows[i][field] !== null) return rows[i][field];
    }
    return null;
  };

  const years = Array.from(byYear.keys()).sort();
  const summaries: YearlySummary[] = [];

  for (const year of years) {
    const rows = byYear.get(year)!;
    const priorEntries = entries.filter((e) => e.date < `${year}-01-01`);

    const startPortfolio =
      lastNonNull(priorEntries, 'portfolioValue') ?? firstNonNull(rows, 'portfolioValue');
    const endPortfolio = lastNonNull(rows, 'portfolioValue');
    const gainKr = rows.reduce((sum, r) => sum + (r.gainKr ?? 0), 0);

    const dailyReturns = rows
      .map((r) => r.portfolioPct1d)
      .filter((v): v is number => v !== null);

    let portfolioPct: number | null = null;
    if (dailyReturns.length > 0) {
      const compounded = dailyReturns.reduce((acc, pct) => acc * (1 + pct / 100), 1);
      portfolioPct = (compounded - 1) * 100;
    }

    const startOmx = lastNonNull(priorEntries, 'omx30') ?? firstNonNull(rows, 'omx30');
    const endOmx = lastNonNull(rows, 'omx30');
    const omx30Pct = pctChange(endOmx, startOmx);

    const startNasdaq = lastNonNull(priorEntries, 'nasdaq') ?? firstNonNull(rows, 'nasdaq');
    const endNasdaq = lastNonNull(rows, 'nasdaq');
    const nasdaqPct = pctChange(endNasdaq, startNasdaq);

    const startGold = lastNonNull(priorEntries, 'gold') ?? firstNonNull(rows, 'gold');
    const endGold = lastNonNull(rows, 'gold');
    const goldPct = pctChange(endGold, startGold);

    const alphaVsOmx =
      portfolioPct !== null && omx30Pct !== null ? portfolioPct - omx30Pct : null;

    const winDays = dailyReturns.filter((r) => r > 0).length;
    const winRatePct = dailyReturns.length > 0 ? (winDays / dailyReturns.length) * 100 : null;
    const tradingDays = rows.filter((r) => r.portfolioValue !== null).length;

    summaries.push({
      year,
      tradingDays,
      startPortfolio,
      endPortfolio,
      gainKr,
      portfolioPct,
      omx30Pct,
      nasdaqPct,
      goldPct,
      alphaVsOmx,
      winRatePct,
    });
  }

  return summaries.reverse();
}

export function formatKr(value: number | null | undefined, showSign = false): string {
  if (value === null || value === undefined || Number.isNaN(value)) return '—';
  const sign = showSign && value > 0 ? '+' : '';
  return `${sign}${new Intl.NumberFormat('sv-SE', {
    maximumFractionDigits: 0,
  }).format(Math.round(value))} kr`;
}

export function formatPct(value: number | null | undefined, showSign = true): string {
  if (value === null || value === undefined || Number.isNaN(value)) return '—';
  const sign = showSign && value > 0 ? '+' : '';
  return `${sign}${value.toFixed(2)}%`;
}

export function formatNum(value: number | null | undefined, decimals = 2): string {
  if (value === null || value === undefined || Number.isNaN(value)) return '—';
  return new Intl.NumberFormat('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(value);
}

export function todayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export type TimeframeKey = '1W' | '1M' | '3M' | 'YTD' | '1Y' | 'ALL';

export interface HorizonReturns {
  '1W': number | null;
  '1M': number | null;
  YTD: number | null;
  '1Y': number | null;
}

function shiftDateISO(isoDate: string, { days = 0, months = 0, years = 0 }): string {
  const d = new Date(`${isoDate}T12:00:00Z`);
  if (years) d.setUTCFullYear(d.getUTCFullYear() + years);
  if (months) d.setUTCMonth(d.getUTCMonth() + months);
  if (days) d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function getTimeframeStartDate(latestDate: string, timeframe: TimeframeKey): string | null {
  switch (timeframe) {
    case '1W':
      return shiftDateISO(latestDate, { days: -7 });
    case '1M':
      return shiftDateISO(latestDate, { months: -1 });
    case '3M':
      return shiftDateISO(latestDate, { months: -3 });
    case 'YTD':
      return `${latestDate.slice(0, 4)}-01-01`;
    case '1Y':
      return shiftDateISO(latestDate, { years: -1 });
    case 'ALL':
    default:
      return null;
  }
}

function findReferenceEntry(
  entries: ComputedEntry[],
  cutoffDate: string,
  field: 'indexedPortfolio' | 'omx30' | 'nasdaq' | 'gold',
  allowFallbackToFirstInRange = false
): ComputedEntry | null {
  // Latest entry on or before cutoffDate with a non-null value
  let ref: ComputedEntry | null = null;
  for (const e of entries) {
    if (e[field] === null) continue;
    if (e.date <= cutoffDate) {
      ref = e;
    } else {
      break;
    }
  }
  if (ref) return ref;

  if (allowFallbackToFirstInRange) {
    const first = entries.find((e) => e.date >= cutoffDate && e[field] !== null);
    return first ?? null;
  }
  return null;
}

export function computeAssetHorizons(
  entries: ComputedEntry[],
  field: 'indexedPortfolio' | 'omx30' | 'nasdaq' | 'gold'
): HorizonReturns {
  const valid = entries.filter((e) => e[field] !== null);
  if (valid.length < 2) {
    return { '1W': null, '1M': null, YTD: null, '1Y': null };
  }

  const latest = valid[valid.length - 1];
  const latestVal = latest[field] as number;

  const calc = (ref: ComputedEntry | null): number | null => {
    if (!ref || ref.id === latest.id) return null;
    const base = ref[field];
    if (base === null || base === 0) return null;
    return ((latestVal - base) / base) * 100;
  };

  const w1Cutoff = shiftDateISO(latest.date, { days: -7 });
  const m1Cutoff = shiftDateISO(latest.date, { months: -1 });
  const y1Cutoff = shiftDateISO(latest.date, { years: -1 });
  const yearStart = `${latest.date.slice(0, 4)}-01-01`;
  const prevYearEnd = `${Number(latest.date.slice(0, 4)) - 1}-12-31`;

  // For YTD: prefer last entry of previous year; otherwise first entry of current year
  const ytdRef =
    findReferenceEntry(valid, prevYearEnd, field, false) ??
    findReferenceEntry(valid, yearStart, field, true);

  return {
    '1W': calc(findReferenceEntry(valid, w1Cutoff, field, false)),
    '1M': calc(findReferenceEntry(valid, m1Cutoff, field, false)),
    YTD: calc(ytdRef),
    '1Y': calc(findReferenceEntry(valid, y1Cutoff, field, false)),
  };
}

export function filterAndRebaseEntries(
  entries: ComputedEntry[],
  timeframe: TimeframeKey
): ComputedEntry[] {
  if (entries.length === 0 || timeframe === 'ALL') return entries;

  const latestDate = entries[entries.length - 1].date;
  const startDate = getTimeframeStartDate(latestDate, timeframe);
  if (!startDate) return entries;

  // Include the last entry strictly before startDate as the anchor when available
  let startIdx = entries.findIndex((e) => e.date >= startDate);
  if (startIdx < 0) return entries.slice(-1);
  if (startIdx > 0 && timeframe !== 'YTD') {
    startIdx = startIdx - 1;
  }

  const sliced = entries.slice(startIdx);
  if (sliced.length === 0) return [];

  const basePortfolio = sliced.find((e) => e.indexedPortfolio !== null)?.indexedPortfolio ?? null;
  const baseOmx = sliced.find((e) => e.omx30 !== null)?.omx30 ?? null;
  const baseNasdaq = sliced.find((e) => e.nasdaq !== null)?.nasdaq ?? null;
  const baseGold = sliced.find((e) => e.gold !== null)?.gold ?? null;

  return sliced.map((e) => ({
    ...e,
    indexedPortfolio:
      basePortfolio && e.indexedPortfolio !== null
        ? Number(((e.indexedPortfolio / basePortfolio) * 100).toFixed(2))
        : null,
    indexedOmx30:
      baseOmx && e.omx30 !== null
        ? Number(((e.omx30 / baseOmx) * 100).toFixed(2))
        : null,
    indexedNasdaq:
      baseNasdaq && e.nasdaq !== null
        ? Number(((e.nasdaq / baseNasdaq) * 100).toFixed(2))
        : null,
    indexedGold:
      baseGold && e.gold !== null
        ? Number(((e.gold / baseGold) * 100).toFixed(2))
        : null,
  }));
}

export function filterAndRebaseByYear(
  entries: ComputedEntry[],
  year: string
): { entries: ComputedEntry[]; hasPriorAnchor: boolean } {
  const yearStart = `${year}-01-01`;
  const yearEntries = entries.filter((e) => e.date.startsWith(`${year}-`));
  if (yearEntries.length === 0) return { entries: [], hasPriorAnchor: false };

  const priorEntries = entries.filter((e) => e.date < yearStart);
  const lastPrior = (field: 'indexedPortfolio' | 'omx30' | 'nasdaq' | 'gold'): number | null => {
    for (let i = priorEntries.length - 1; i >= 0; i--) {
      const val = priorEntries[i][field];
      if (val !== null) return val;
    }
    return null;
  };

  const priorPortfolio = lastPrior('indexedPortfolio');
  const basePortfolio =
    priorPortfolio ?? yearEntries.find((e) => e.indexedPortfolio !== null)?.indexedPortfolio ?? null;
  const baseOmx =
    lastPrior('omx30') ?? yearEntries.find((e) => e.omx30 !== null)?.omx30 ?? null;
  const baseNasdaq =
    lastPrior('nasdaq') ?? yearEntries.find((e) => e.nasdaq !== null)?.nasdaq ?? null;
  const baseGold =
    lastPrior('gold') ?? yearEntries.find((e) => e.gold !== null)?.gold ?? null;

  const rebased = yearEntries.map((e) => ({
    ...e,
    indexedPortfolio:
      basePortfolio && e.indexedPortfolio !== null
        ? Number(((e.indexedPortfolio / basePortfolio) * 100).toFixed(2))
        : null,
    indexedOmx30:
      baseOmx && e.omx30 !== null
        ? Number(((e.omx30 / baseOmx) * 100).toFixed(2))
        : null,
    indexedNasdaq:
      baseNasdaq && e.nasdaq !== null
        ? Number(((e.nasdaq / baseNasdaq) * 100).toFixed(2))
        : null,
    indexedGold:
      baseGold && e.gold !== null
        ? Number(((e.gold / baseGold) * 100).toFixed(2))
        : null,
  }));

  return { entries: rebased, hasPriorAnchor: priorPortfolio !== null };
}

export function formatSyncTimestamp(iso: string | null | undefined): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  const now = new Date();
  const sameDay =
    d.getFullYear() === now.getFullYear() &&
    d.getMonth() === now.getMonth() &&
    d.getDate() === now.getDate();
  const time = `${pad(d.getHours())}:${pad(d.getMinutes())}`;
  if (sameDay) return time;
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${time}`;
}

export function formatSyncTimestampFull(iso: string | null | undefined): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}


