const SYMBOLS = {
  omx30: { ticker: '^OMX', label: 'OMXS30' },
  nasdaq: { ticker: '^IXIC', label: 'Nasdaq' },
  usdSek: { ticker: 'SEK=X', label: 'USD/SEK' },
  gold: { ticker: 'GC=F', label: 'Gold' },
};

const USER_AGENT =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36';

async function fetchYahooChart(ticker, params = 'interval=1d&range=5d') {
  const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(ticker)}?${params}`;
  const res = await fetch(url, {
    headers: {
      'User-Agent': USER_AGENT,
      Accept: 'application/json',
    },
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} for ${ticker}`);
  }
  const json = await res.json();
  const result = json?.chart?.result?.[0];
  if (!result) {
    throw new Error(`No chart data returned for ${ticker}`);
  }
  return result;
}

function roundTo(val, decimals = 2) {
  if (typeof val !== 'number' || Number.isNaN(val)) return null;
  const factor = 10 ** decimals;
  return Math.round(val * factor) / factor;
}

function toExchangeDate(unixSec, gmtoffset = 0) {
  return new Date((unixSec + gmtoffset) * 1000).toISOString().slice(0, 10);
}

function extractPriceAndPrevClose(chart) {
  const meta = chart.meta || {};
  const timestamps = chart.timestamp || [];
  const rawCloses = chart.indicators?.quote?.[0]?.close || [];
  const gmtoffset = typeof meta.gmtoffset === 'number' ? meta.gmtoffset : 0;

  // Deduplicate by exchange local date, keeping the latest valid close per trading day
  const byDate = new Map();
  for (let i = 0; i < timestamps.length; i++) {
    const close = rawCloses[i];
    if (typeof close === 'number' && !Number.isNaN(close)) {
      byDate.set(toExchangeDate(timestamps[i], gmtoffset), close);
    }
  }
  const dailyBars = Array.from(byDate.entries()).sort((a, b) => a[0].localeCompare(b[0]));

  const latestBar = dailyBars.length > 0 ? dailyBars[dailyBars.length - 1] : null;
  const price =
    typeof meta.regularMarketPrice === 'number' && !Number.isNaN(meta.regularMarketPrice)
      ? meta.regularMarketPrice
      : latestBar?.[1] ?? null;

  let prevClose = null;
  if (typeof meta.previousClose === 'number' && !Number.isNaN(meta.previousClose)) {
    prevClose = meta.previousClose;
  } else if (dailyBars.length >= 2) {
    const marketDate =
      typeof meta.regularMarketTime === 'number'
        ? toExchangeDate(meta.regularMarketTime, gmtoffset)
        : latestBar[0];
    // If the latest bar is from today's session, the bar right before it is yesterday's close
    prevClose =
      latestBar[0] >= marketDate
        ? dailyBars[dailyBars.length - 2][1]
        : dailyBars[dailyBars.length - 1][1];
  } else if (typeof meta.chartPreviousClose === 'number' && !Number.isNaN(meta.chartPreviousClose)) {
    prevClose = meta.chartPreviousClose;
  }

  return { price, prevClose };
}

export async function fetchLatestMarketData() {
  const entries = Object.entries(SYMBOLS);
  const results = {};
  const errors = {};

  await Promise.all(
    entries.map(async ([key, { ticker }]) => {
      try {
        const chart = await fetchYahooChart(ticker, 'interval=1d&range=5d');
        const meta = chart.meta || {};
        const { price, prevClose } = extractPriceAndPrevClose(chart);
        const decimals = key === 'usdSek' ? 4 : 2;

        results[key] = {
          value: roundTo(price, decimals),
          previousClose: roundTo(prevClose, decimals),
          currency: meta.currency || null,
          marketTime: meta.regularMarketTime
            ? new Date(meta.regularMarketTime * 1000).toISOString()
            : null,
          ticker,
        };
      } catch (err) {
        errors[key] = err.message || 'Fetch failed';
      }
    })
  );

  return {
    fetchedAt: new Date().toISOString(),
    data: results,
    errors,
    partial: Object.keys(errors).length > 0 && Object.keys(results).length > 0,
    ok: Object.keys(results).length > 0,
  };
}

export async function fetchMarketDataForDate(dateStr) {
  // dateStr: YYYY-MM-DD
  const target = new Date(`${dateStr}T23:59:59Z`);
  if (Number.isNaN(target.getTime())) {
    throw new Error('Invalid date format. Expected YYYY-MM-DD.');
  }
  const period2 = Math.floor(target.getTime() / 1000) + 86400; // +1 day buffer
  const period1 = period2 - 10 * 86400; // 10 days lookback for weekends/holidays

  const entries = Object.entries(SYMBOLS);
  const results = {};
  const errors = {};

  await Promise.all(
    entries.map(async ([key, { ticker }]) => {
      try {
        const chart = await fetchYahooChart(
          ticker,
          `interval=1d&period1=${period1}&period2=${period2}`
        );
        const timestamps = chart.timestamp || [];
        const closes = chart.indicators?.quote?.[0]?.close || [];
        const decimals = key === 'usdSek' ? 4 : 2;

        let chosenClose = null;
        let chosenDate = null;

        for (let i = 0; i < timestamps.length; i++) {
          const tsDate = new Date(timestamps[i] * 1000).toISOString().slice(0, 10);
          const closeVal = closes[i];
          if (typeof closeVal === 'number' && !Number.isNaN(closeVal) && tsDate <= dateStr) {
            chosenClose = closeVal;
            chosenDate = tsDate;
          }
        }

        if (chosenClose !== null) {
          results[key] = {
            value: roundTo(chosenClose, decimals),
            matchedDate: chosenDate,
            ticker,
          };
        } else {
          errors[key] = `No trading data found on or before ${dateStr}`;
        }
      } catch (err) {
        errors[key] = err.message || 'Fetch failed';
      }
    })
  );

  return {
    requestedDate: dateStr,
    fetchedAt: new Date().toISOString(),
    data: results,
    errors,
    ok: Object.keys(results).length > 0,
  };
}

// Cached Yahoo Finance session cookie + crumb for calendarEvents (earnings dates)
let yahooAuthCache = { cookie: null, crumb: null, fetchedAt: 0 };

async function getYahooAuth() {
  const now = Date.now();
  if (yahooAuthCache.cookie && yahooAuthCache.crumb && now - yahooAuthCache.fetchedAt < 30 * 60 * 1000) {
    return yahooAuthCache;
  }
  try {
    const initRes = await fetch('https://fc.yahoo.com', {
      headers: { 'User-Agent': USER_AGENT },
      redirect: 'manual',
      signal: AbortSignal.timeout(6000),
    });
    const setCookies = initRes.headers.getSetCookie ? initRes.headers.getSetCookie() : [];
    const cookieHeader = setCookies.map((c) => c.split(';')[0]).join('; ');
    if (!cookieHeader) return { cookie: null, crumb: null };

    const crumbRes = await fetch('https://query1.finance.yahoo.com/v1/test/getcrumb', {
      headers: { 'User-Agent': USER_AGENT, Cookie: cookieHeader },
      signal: AbortSignal.timeout(6000),
    });
    if (!crumbRes.ok) return { cookie: null, crumb: null };
    const crumb = (await crumbRes.text()).trim();
    if (!crumb) return { cookie: null, crumb: null };

    yahooAuthCache = { cookie: cookieHeader, crumb, fetchedAt: now };
    return yahooAuthCache;
  } catch {
    return { cookie: null, crumb: null };
  }
}

async function fetchQuoteSummaryForTicker(ticker, auth, includeEarnings = true) {
  if (!auth?.cookie || !auth?.crumb) return { nextEarningsDate: null, marketCap: null };
  try {
    const modules = includeEarnings ? 'calendarEvents,price,summaryDetail' : 'price,summaryDetail';
    const url = `https://query2.finance.yahoo.com/v10/finance/quoteSummary/${encodeURIComponent(
      ticker
    )}?modules=${modules}&crumb=${encodeURIComponent(auth.crumb)}`;
    const res = await fetch(url, {
      headers: { 'User-Agent': USER_AGENT, Cookie: auth.cookie, Accept: 'application/json' },
      signal: AbortSignal.timeout(6000),
    });
    if (!res.ok) return { nextEarningsDate: null, marketCap: null };
    const json = await res.json();
    const summary = json?.quoteSummary?.result?.[0];

    let nextEarningsDate = null;
    const dates = summary?.calendarEvents?.earnings?.earningsDate;
    if (Array.isArray(dates) && dates.length > 0) {
      const first = dates[0];
      if (first?.fmt && /^\d{4}-\d{2}-\d{2}$/.test(first.fmt)) {
        nextEarningsDate = first.fmt;
      } else if (typeof first?.raw === 'number') {
        nextEarningsDate = new Date(first.raw * 1000).toISOString().slice(0, 10);
      }
    }

    const rawMarketCap =
      summary?.price?.marketCap?.raw ?? summary?.summaryDetail?.marketCap?.raw ?? null;
    const marketCap =
      typeof rawMarketCap === 'number' && Number.isFinite(rawMarketCap) && rawMarketCap > 0
        ? rawMarketCap
        : null;

    const exchangeName = summary?.price?.exchangeName || summary?.price?.exchange || null;

    return { nextEarningsDate, marketCap, exchangeName };
  } catch {
    return { nextEarningsDate: null, marketCap: null, exchangeName: null };
  }
}

const EXCHANGE_DISPLAY_MAP = {
  NMS: 'NASDAQ',
  NGM: 'NASDAQ',
  NCM: 'NASDAQ',
  NASDAQGS: 'NASDAQ',
  NASDAQGM: 'NASDAQ',
  NASDAQCM: 'NASDAQ',
  NASDAQ: 'NASDAQ',
  NYQ: 'NYSE',
  NYSE: 'NYSE',
  PCX: 'NYSE Arca',
  NYSEARCA: 'NYSE Arca',
  'NYSE ARCA': 'NYSE Arca',
  ASE: 'NYSE American',
  AMEX: 'NYSE American',
  'NYSE AMERICAN': 'NYSE American',
  'NYSE MKT': 'NYSE American',
  BTS: 'Cboe BZX',
  BATS: 'Cboe BZX',
  'CBOE BZX': 'Cboe BZX',
  STO: 'Stockholm',
  STOCKHOLM: 'Stockholm',
  'OMX STOCKHOLM': 'Stockholm',
  CPH: 'Copenhagen',
  COPENHAGEN: 'Copenhagen',
  HEL: 'Helsinki',
  HELSINKI: 'Helsinki',
  OSL: 'Oslo',
  OSLO: 'Oslo',
  GER: 'XETRA',
  XETRA: 'XETRA',
  FRA: 'Frankfurt',
  FRANKFURT: 'Frankfurt',
  LSE: 'London',
  LON: 'London',
  LONDON: 'London',
  PAR: 'Paris',
  PARIS: 'Paris',
  AMS: 'Amsterdam',
  AMSTERDAM: 'Amsterdam',
  TOR: 'Toronto',
  TSX: 'Toronto',
  TORONTO: 'Toronto',
  HKG: 'Hong Kong',
  HKSE: 'Hong Kong',
  TYO: 'Tokyo',
  JPX: 'Tokyo',
  TOKYO: 'Tokyo',
  KSC: 'KRX',
  KOE: 'KRX',
  KRX: 'KRX',
  KSE: 'KRX',
  PNK: 'OTC',
  OTC: 'OTC',
  'OTHER OTC': 'OTC',
  'OTC MARKETS': 'OTC',
};

function formatExchangeName(meta, summaryExchange, ticker = '') {
  const candidates = [meta?.fullExchangeName, summaryExchange, meta?.exchangeName];
  for (const raw of candidates) {
    if (typeof raw !== 'string') continue;
    const trimmed = raw.trim();
    if (!trimmed) continue;
    const mapped = EXCHANGE_DISPLAY_MAP[trimmed.toUpperCase()];
    if (mapped) return mapped;
    return trimmed;
  }
  const upperTicker = String(ticker || '').toUpperCase();
  if (upperTicker.endsWith('.ST')) return 'Stockholm';
  if (upperTicker.endsWith('.CO')) return 'Copenhagen';
  if (upperTicker.endsWith('.HE')) return 'Helsinki';
  if (upperTicker.endsWith('.OL')) return 'Oslo';
  if (upperTicker.endsWith('.DE')) return 'XETRA';
  if (upperTicker.endsWith('.L')) return 'London';
  return null;
}

const FIVE_YEAR_CACHE_TTL_MS = 6 * 60 * 60 * 1000;
const fiveYearBaseCache = new Map();

async function fetchFiveYearAgoClose(ticker) {
  const now = new Date();
  const target = new Date(Date.UTC(now.getUTCFullYear() - 5, now.getUTCMonth(), now.getUTCDate(), 23, 59, 59));
  const targetDateStr = target.toISOString().slice(0, 10);
  const cacheKey = `${ticker}|${targetDateStr}`;

  const cached = fiveYearBaseCache.get(cacheKey);
  if (cached && Date.now() - cached.ts < FIVE_YEAR_CACHE_TTL_MS) {
    return cached.close;
  }

  const period2 = Math.floor(target.getTime() / 1000) + 86400; // +1 day buffer
  const period1 = period2 - 14 * 86400; // 14-day lookback for weekends/holidays

  try {
    const chart = await fetchYahooChart(
      ticker,
      `interval=1d&period1=${period1}&period2=${period2}`
    );
    const meta = chart.meta || {};
    const timestamps = chart.timestamp || [];
    const closes = chart.indicators?.quote?.[0]?.close || [];
    const gmtoffset = typeof meta.gmtoffset === 'number' ? meta.gmtoffset : 0;

    let chosenClose = null;
    for (let i = 0; i < timestamps.length; i++) {
      const closeVal = closes[i];
      if (typeof closeVal === 'number' && Number.isFinite(closeVal) && closeVal > 0) {
        const tsDate = toExchangeDate(timestamps[i], gmtoffset);
        if (tsDate <= targetDateStr) {
          chosenClose = closeVal;
        }
      }
    }

    fiveYearBaseCache.set(cacheKey, { ts: Date.now(), close: chosenClose });
    return chosenClose;
  } catch {
    fiveYearBaseCache.set(cacheKey, { ts: Date.now(), close: null });
    return null;
  }
}

export async function fetchStockQuotes(tickers = [], includeEarnings = true) {
  const unique = Array.from(
    new Set(tickers.map((t) => String(t || '').trim().toUpperCase()).filter(Boolean))
  );

  // Also fetch FX rates so frontend can convert USD/EUR holdings to SEK accurately
  const fxTickers = ['SEK=X', 'EURSEK=X'];
  const auth = await getYahooAuth();

  const quotes = {};
  const errors = {};
  const fxRates = { SEK: 1 };

  await Promise.all([
    ...fxTickers.map(async (fx) => {
      try {
        const chart = await fetchYahooChart(fx, 'interval=1d&range=5d');
        const price = chart.meta?.regularMarketPrice;
        if (typeof price === 'number' && Number.isFinite(price)) {
          if (fx === 'SEK=X') fxRates.USD = roundTo(price, 4);
          if (fx === 'EURSEK=X') fxRates.EUR = roundTo(price, 4);
        }
      } catch {
        // fallback handled by caller
      }
    }),
    ...unique.map(async (ticker) => {
      try {
        const [chart, summary, fiveYearAgoClose] = await Promise.all([
          fetchYahooChart(ticker, 'interval=1d&range=5d'),
          fetchQuoteSummaryForTicker(ticker, auth, includeEarnings),
          fetchFiveYearAgoClose(ticker),
        ]);
        const meta = chart.meta || {};
        const { price, prevClose } = extractPriceAndPrevClose(chart);
        const changePct =
          typeof price === 'number' && typeof prevClose === 'number' && prevClose > 0
            ? roundTo(((price - prevClose) / prevClose) * 100, 2)
            : null;
        const change5yPct =
          typeof price === 'number' && typeof fiveYearAgoClose === 'number' && fiveYearAgoClose > 0
            ? roundTo(((price - fiveYearAgoClose) / fiveYearAgoClose) * 100, 2)
            : null;

        const fallbackMarketCap =
          typeof meta.marketCap === 'number' && Number.isFinite(meta.marketCap) && meta.marketCap > 0
            ? meta.marketCap
            : null;

        quotes[ticker] = {
          ticker,
          name: meta.shortName || meta.longName || ticker,
          exchange: formatExchangeName(meta, summary.exchangeName, ticker),
          price: roundTo(price, 2),
          previousClose: roundTo(prevClose, 2),
          changePct,
          change5yPct,
          marketCap: summary.marketCap ?? fallbackMarketCap,
          currency: (meta.currency || (ticker.endsWith('.ST') ? 'SEK' : 'USD')).toUpperCase(),
          nextEarningsDate: summary.nextEarningsDate,
        };
      } catch (err) {
        errors[ticker] = err.message || 'Quote fetch failed';
      }
    }),
  ]);

  return {
    fetchedAt: new Date().toISOString(),
    fxRates,
    quotes,
    errors,
  };
}

function pctChange(current, previous) {
  if (current == null || previous == null || previous === 0) return null;
  return Number((((current - previous) / previous) * 100).toFixed(2));
}

function absChange(current, previous) {
  if (current == null || previous == null) return null;
  return Number((current - previous).toFixed(2));
}

const HISTORY_CACHE_TTL_MS = 5 * 60 * 1000;
const symbolHistoryCache = new Map();

export async function fetchSymbolHistory(symbol, range = '2y') {
  const cleanSymbol = String(symbol || '').trim().toUpperCase();
  if (!cleanSymbol || !/^[A-Z0-9.\-^=]{1,20}$/.test(cleanSymbol)) {
    throw new Error('Invalid ticker symbol');
  }
  const allowedRanges = new Set(['1mo', '3mo', '6mo', 'ytd', '1y', '2y', '5y']);
  const safeRange = allowedRanges.has(String(range).toLowerCase()) ? String(range).toLowerCase() : '2y';

  const cacheKey = `${cleanSymbol}|${safeRange}`;
  const cached = symbolHistoryCache.get(cacheKey);
  if (cached && Date.now() - cached.ts < HISTORY_CACHE_TTL_MS) {
    return { ...cached.data, cached: true };
  }

  const chart = await fetchYahooChart(cleanSymbol, `range=${safeRange}&interval=1d`);
  const meta = chart.meta || {};
  const timestamps = chart.timestamp || [];
  const quote = chart.indicators?.quote?.[0] || {};
  const closes = quote.close || [];
  const highs = quote.high || [];
  const lows = quote.low || [];
  const gmtoffset = typeof meta.gmtoffset === 'number' ? meta.gmtoffset : 0;

  // Deduplicate by exchange local date, keeping latest valid bar per day
  const byDate = new Map();
  for (let i = 0; i < timestamps.length; i++) {
    const close = closes[i];
    if (close != null && Number.isFinite(close)) {
      const date = toExchangeDate(timestamps[i], gmtoffset);
      const pt = { date, close: Number(close.toFixed(2)) };
      if (highs[i] != null && Number.isFinite(highs[i])) pt.high = Number(highs[i].toFixed(2));
      if (lows[i] != null && Number.isFinite(lows[i])) pt.low = Number(lows[i].toFixed(2));
      byDate.set(date, pt);
    }
  }
  const points = Array.from(byDate.values()).sort((a, b) => a.date.localeCompare(b.date));

  if (points.length < 2) {
    throw new Error(`Insufficient price history for ${cleanSymbol}`);
  }

  const { price: extractedPrice, prevClose } = extractPriceAndPrevClose(chart);
  const latestPrice = Number((extractedPrice ?? points[points.length - 1].close).toFixed(2));
  const lastIdx = points.length - 1;
  const latestDateStr = points[lastIdx].date;
  const currentYear = latestDateStr.slice(0, 4);

  const dayPrev = prevClose ?? points[Math.max(0, lastIdx - 1)].close;
  const weekPrev = points[Math.max(0, lastIdx - 5)].close;
  const monthPrev = points[Math.max(0, lastIdx - 21)].close;

  // YTD baseline: last trading day of previous calendar year
  let ytdPrev = null;
  for (let i = lastIdx; i >= 0; i--) {
    if (points[i].date < `${currentYear}-01-01`) {
      ytdPrev = points[i].close;
      break;
    }
  }
  if (ytdPrev == null) ytdPrev = points[0].close;

  // 1Y baseline: closest trading day on or before 1 calendar year ago
  const oneYearAgoDate = new Date(`${latestDateStr}T00:00:00Z`);
  oneYearAgoDate.setUTCFullYear(oneYearAgoDate.getUTCFullYear() - 1);
  const oneYearAgoStr = oneYearAgoDate.toISOString().slice(0, 10);
  let yearPrev = points[0].close;
  for (let i = lastIdx; i >= 0; i--) {
    if (points[i].date <= oneYearAgoStr) {
      yearPrev = points[i].close;
      break;
    }
  }

  const data = {
    symbol: cleanSymbol,
    name: meta.shortName || meta.longName || cleanSymbol,
    exchange: formatExchangeName(meta, null, cleanSymbol),
    price: latestPrice,
    currency: (meta.currency || (cleanSymbol.endsWith('.ST') ? 'SEK' : 'USD')).toUpperCase(),
    marketState: meta.marketState || 'CLOSED',
    change1D: absChange(latestPrice, dayPrev),
    change1DPct: pctChange(latestPrice, dayPrev),
    change1W: absChange(latestPrice, weekPrev),
    change1WPct: pctChange(latestPrice, weekPrev),
    change1M: absChange(latestPrice, monthPrev),
    change1MPct: pctChange(latestPrice, monthPrev),
    changeYTD: absChange(latestPrice, ytdPrev),
    changeYTDPct: pctChange(latestPrice, ytdPrev),
    change1Y: absChange(latestPrice, yearPrev),
    change1YPct: pctChange(latestPrice, yearPrev),
    dayHigh: meta.regularMarketDayHigh != null ? Number(meta.regularMarketDayHigh.toFixed(2)) : null,
    dayLow: meta.regularMarketDayLow != null ? Number(meta.regularMarketDayLow.toFixed(2)) : null,
    fiftyTwoWeekHigh:
      meta.fiftyTwoWeekHigh != null ? Number(meta.fiftyTwoWeekHigh.toFixed(2)) : null,
    fiftyTwoWeekLow:
      meta.fiftyTwoWeekLow != null ? Number(meta.fiftyTwoWeekLow.toFixed(2)) : null,
    points,
  };

  symbolHistoryCache.set(cacheKey, { ts: Date.now(), data });
  return { ...data, cached: false };
}

const INDICES_CACHE_TTL_MS = 5 * 60 * 1000;
let headerIndicesCache = null;

function shiftDateISO(isoDate, { days = 0, months = 0, years = 0 }) {
  const d = new Date(`${isoDate}T12:00:00Z`);
  if (years) d.setUTCFullYear(d.getUTCFullYear() + years);
  if (months) d.setUTCMonth(d.getUTCMonth() + months);
  if (days) d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

function findCloseOnOrBefore(bars, cutoffDate) {
  let chosen = null;
  for (let i = bars.length - 1; i >= 0; i--) {
    if (bars[i].date <= cutoffDate) {
      chosen = bars[i].close;
      break;
    }
  }
  return chosen;
}

function extractDailyBars(historyChart) {
  if (!historyChart) return [];
  const histMeta = historyChart.meta || {};
  const timestamps = historyChart.timestamp || [];
  const rawCloses = historyChart.indicators?.quote?.[0]?.close || [];
  const gmtoffset = typeof histMeta.gmtoffset === 'number' ? histMeta.gmtoffset : 0;

  const byDate = new Map();
  for (let i = 0; i < timestamps.length; i++) {
    const close = rawCloses[i];
    if (typeof close === 'number' && Number.isFinite(close)) {
      const date = toExchangeDate(timestamps[i], gmtoffset);
      byDate.set(date, { date, close });
    }
  }
  return Array.from(byDate.values()).sort((a, b) => a.date.localeCompare(b.date));
}

function computeHorizons(bars, price, latestDate) {
  if (bars.length < 2 || typeof price !== 'number' || !Number.isFinite(price)) {
    return { '1W': null, '1M': null, YTD: null, '1Y': null };
  }
  const currentYear = latestDate.slice(0, 4);
  const prevYearEnd = `${Number(currentYear) - 1}-12-31`;

  const w1Base = findCloseOnOrBefore(bars, shiftDateISO(latestDate, { days: -7 }));
  const m1Base = findCloseOnOrBefore(bars, shiftDateISO(latestDate, { months: -1 }));
  const ytdBase = findCloseOnOrBefore(bars, prevYearEnd) ?? bars[0].close;
  const y1Base = findCloseOnOrBefore(bars, shiftDateISO(latestDate, { years: -1 }));

  return {
    '1W': pctChange(price, w1Base),
    '1M': pctChange(price, m1Base),
    YTD: pctChange(price, ytdBase),
    '1Y': pctChange(price, y1Base),
  };
}

export async function fetchHeaderIndices(forceRefresh = false) {
  if (
    !forceRefresh &&
    headerIndicesCache &&
    Date.now() - headerIndicesCache.ts < INDICES_CACHE_TTL_MS
  ) {
    return { ...headerIndicesCache.payload, cached: true };
  }

  const entries = Object.entries(SYMBOLS);
  const data = {};
  const errors = {};

  await Promise.all(
    entries.map(async ([key, { ticker }]) => {
      try {
        const needsHorizons = key !== 'usdSek';
        const [liveChart, historyChart] = await Promise.all([
          fetchYahooChart(ticker, 'range=1d&interval=5m'),
          needsHorizons ? fetchYahooChart(ticker, 'range=2y&interval=1d') : Promise.resolve(null),
        ]);

        const liveMeta = liveChart.meta || {};
        const fallback = historyChart ? extractPriceAndPrevClose(historyChart) : { price: null, prevClose: null };

        const price =
          typeof liveMeta.regularMarketPrice === 'number' && !Number.isNaN(liveMeta.regularMarketPrice)
            ? liveMeta.regularMarketPrice
            : fallback.price;

        const prevClose =
          typeof liveMeta.previousClose === 'number' && !Number.isNaN(liveMeta.previousClose)
            ? liveMeta.previousClose
            : typeof liveMeta.chartPreviousClose === 'number' && !Number.isNaN(liveMeta.chartPreviousClose)
            ? liveMeta.chartPreviousClose
            : fallback.prevClose;

        const decimals = key === 'usdSek' ? 4 : 2;

        const item = {
          value: roundTo(price, decimals),
          previousClose: roundTo(prevClose, decimals),
          change1DPct: pctChange(price, prevClose),
          marketTime: liveMeta.regularMarketTime
            ? new Date(liveMeta.regularMarketTime * 1000).toISOString()
            : null,
          marketState: liveMeta.marketState || null,
          ticker,
        };

        if (needsHorizons && historyChart) {
          const bars = extractDailyBars(historyChart);
          const histMeta = historyChart.meta || {};
          const gmtoffset = typeof histMeta.gmtoffset === 'number' ? histMeta.gmtoffset : 0;
          const latestDate =
            typeof liveMeta.regularMarketTime === 'number'
              ? toExchangeDate(liveMeta.regularMarketTime, gmtoffset)
              : bars.length > 0
              ? bars[bars.length - 1].date
              : new Date().toISOString().slice(0, 10);
          item.horizons = computeHorizons(bars, price, latestDate);
        }

        data[key] = item;
      } catch (err) {
        errors[key] = err.message || 'Fetch failed';
      }
    })
  );

  const payload = {
    fetchedAt: new Date().toISOString(),
    cached: false,
    data,
    errors,
    partial: Object.keys(errors).length > 0 && Object.keys(data).length > 0,
    ok: Object.keys(data).length > 0,
  };

  if (payload.ok) {
    headerIndicesCache = { ts: Date.now(), payload };
  }

  return payload;
}

