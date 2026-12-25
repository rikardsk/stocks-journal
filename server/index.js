import express from 'express';
import cors from 'cors';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { createSeedData, MACRO_PRESET_EVENTS, HOLIDAY_PRESET_EVENTS } from './seedData.js';
import {
  fetchHeaderIndices,
  fetchLatestMarketData,
  fetchMarketDataForDate,
  fetchStockQuotes,
  fetchSymbolHistory,
} from './marketService.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const DATA_DIR = path.join(ROOT_DIR, 'data');
const DATA_FILE = path.join(DATA_DIR, 'journal.json');
const DIST_DIR = path.join(ROOT_DIR, 'dist');

const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors());
app.use(express.json({ limit: '10mb' }));

function ensureStore() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(DATA_FILE)) {
    const seed = createSeedData();
    fs.writeFileSync(DATA_FILE, JSON.stringify(seed, null, 2), 'utf8');
    return seed;
  }
  try {
    const raw = fs.readFileSync(DATA_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed.portfolio)) parsed.portfolio = [];
    if (!Array.isArray(parsed.watchlist)) parsed.watchlist = [];
    return parsed;
  } catch {
    const seed = createSeedData();
    fs.writeFileSync(DATA_FILE, JSON.stringify(seed, null, 2), 'utf8');
    return seed;
  }
}

function saveStore(store) {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  store.entries.sort((a, b) => a.date.localeCompare(b.date));
  store.events.sort((a, b) => a.date.localeCompare(b.date));
  fs.writeFileSync(DATA_FILE, JSON.stringify(store, null, 2), 'utf8');
}

function parseOptionalNumber(val) {
  if (val === '' || val === null || val === undefined) return null;
  const n = Number(val);
  return Number.isFinite(n) ? n : null;
}

// Get full journal data
app.get('/api/data', (_req, res) => {
  const store = ensureStore();
  res.json(store);
});

// Upsert a journal entry (by id or by date)
app.post('/api/entries', (req, res) => {
  const store = ensureStore();
  const body = req.body || {};
  if (!body.date || typeof body.date !== 'string') {
    return res.status(400).json({ error: 'Date (YYYY-MM-DD) is required.' });
  }

  const normalized = {
    id: body.id || crypto.randomUUID(),
    date: body.date.slice(0, 10),
    omx30: parseOptionalNumber(body.omx30),
    portfolioValue: parseOptionalNumber(body.portfolioValue),
    cashFlowKr: parseOptionalNumber(body.cashFlowKr) ?? 0,
    usdSek: parseOptionalNumber(body.usdSek),
    nasdaq: parseOptionalNumber(body.nasdaq),
    gold: parseOptionalNumber(body.gold),
    comments: typeof body.comments === 'string' ? body.comments.trim() : '',
  };

  const existingIdx = store.entries.findIndex(
    (e) => e.id === normalized.id || e.date === normalized.date
  );

  if (existingIdx >= 0) {
    normalized.id = store.entries[existingIdx].id;
    store.entries[existingIdx] = normalized;
  } else {
    store.entries.push(normalized);
  }

  store.isSampleData = false;
  saveStore(store);
  res.json({ entry: normalized, entries: store.entries });
});

// Update entry by id
app.put('/api/entries/:id', (req, res) => {
  const store = ensureStore();
  const idx = store.entries.findIndex((e) => e.id === req.params.id);
  if (idx < 0) {
    return res.status(404).json({ error: 'Entry not found.' });
  }
  const body = req.body || {};
  const updated = {
    ...store.entries[idx],
    date: body.date ? String(body.date).slice(0, 10) : store.entries[idx].date,
    omx30: parseOptionalNumber(body.omx30),
    portfolioValue: parseOptionalNumber(body.portfolioValue),
    cashFlowKr: parseOptionalNumber(body.cashFlowKr) ?? 0,
    usdSek: parseOptionalNumber(body.usdSek),
    nasdaq: parseOptionalNumber(body.nasdaq),
    gold: parseOptionalNumber(body.gold),
    comments: typeof body.comments === 'string' ? body.comments.trim() : '',
  };
  store.entries[idx] = updated;
  store.isSampleData = false;
  saveStore(store);
  res.json({ entry: updated, entries: store.entries });
});

// Delete single entry
app.delete('/api/entries/:id', (req, res) => {
  const store = ensureStore();
  store.entries = store.entries.filter((e) => e.id !== req.params.id);
  store.isSampleData = false;
  saveStore(store);
  res.json({ entries: store.entries });
});

// Clear all entries (e.g. to clear sample data)
app.delete('/api/entries', (_req, res) => {
  const store = ensureStore();
  store.entries = [];
  store.isSampleData = false;
  saveStore(store);
  res.json({ entries: [] });
});

// Bulk import entries (from Excel/CSV)
app.post('/api/entries/bulk', (req, res) => {
  const store = ensureStore();
  const { entries: incoming = [], mode = 'merge' } = req.body || {};
  if (!Array.isArray(incoming)) {
    return res.status(400).json({ error: 'entries must be an array.' });
  }

  if (mode === 'replace') {
    store.entries = [];
  }

  let added = 0;
  let updated = 0;

  for (const row of incoming) {
    if (!row?.date) continue;
    const dateStr = String(row.date).slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) continue;

    const normalized = {
      id: crypto.randomUUID(),
      date: dateStr,
      omx30: parseOptionalNumber(row.omx30),
      portfolioValue: parseOptionalNumber(row.portfolioValue),
      cashFlowKr: parseOptionalNumber(row.cashFlowKr) ?? 0,
      usdSek: parseOptionalNumber(row.usdSek),
      nasdaq: parseOptionalNumber(row.nasdaq),
      gold: parseOptionalNumber(row.gold),
      comments: typeof row.comments === 'string' ? row.comments.trim() : '',
    };

    const idx = store.entries.findIndex((e) => e.date === dateStr);
    if (idx >= 0) {
      normalized.id = store.entries[idx].id;
      store.entries[idx] = normalized;
      updated++;
    } else {
      store.entries.push(normalized);
      added++;
    }
  }

  store.isSampleData = false;
  saveStore(store);
  res.json({ added, updated, entries: store.entries });
});

// Events CRUD
app.post('/api/events', (req, res) => {
  const store = ensureStore();
  const body = req.body || {};
  if (!body.date || !body.title) {
    return res.status(400).json({ error: 'date and title are required.' });
  }
  const event = {
    id: crypto.randomUUID(),
    date: String(body.date).slice(0, 10),
    type: body.type || 'OTHER',
    title: String(body.title).trim(),
    impact: body.impact || 'medium',
    notes: typeof body.notes === 'string' ? body.notes.trim() : '',
  };
  store.events.push(event);
  saveStore(store);
  res.json({ event, events: store.events });
});

app.put('/api/events/:id', (req, res) => {
  const store = ensureStore();
  const idx = store.events.findIndex((e) => e.id === req.params.id);
  if (idx < 0) return res.status(404).json({ error: 'Event not found.' });
  const body = req.body || {};
  store.events[idx] = {
    ...store.events[idx],
    date: body.date ? String(body.date).slice(0, 10) : store.events[idx].date,
    type: body.type || store.events[idx].type,
    title: body.title ? String(body.title).trim() : store.events[idx].title,
    impact: body.impact || store.events[idx].impact,
    notes: typeof body.notes === 'string' ? body.notes.trim() : store.events[idx].notes,
  };
  saveStore(store);
  res.json({ event: store.events[idx], events: store.events });
});

app.delete('/api/events/:id', (req, res) => {
  const store = ensureStore();
  store.events = store.events.filter((e) => e.id !== req.params.id);
  saveStore(store);
  res.json({ events: store.events });
});

app.post('/api/events/seed-macro', (_req, res) => {
  const store = ensureStore();
  let added = 0;
  for (const preset of MACRO_PRESET_EVENTS) {
    const exists = store.events.some(
      (e) => e.date === preset.date && e.title.toLowerCase() === preset.title.toLowerCase()
    );
    if (!exists) {
      store.events.push({ id: crypto.randomUUID(), ...preset });
      added++;
    }
  }
  saveStore(store);
  res.json({ added, events: store.events });
});

app.post('/api/events/seed-holidays', (_req, res) => {
  const store = ensureStore();
  let added = 0;
  for (const preset of HOLIDAY_PRESET_EVENTS) {
    const exists = store.events.some(
      (e) => e.date === preset.date && e.title.toLowerCase() === preset.title.toLowerCase()
    );
    if (!exists) {
      store.events.push({ id: crypto.randomUUID(), ...preset });
      added++;
    }
  }
  saveStore(store);
  res.json({ added, events: store.events });
});

// Portfolio CRUD
app.post('/api/portfolio', (req, res) => {
  const store = ensureStore();
  const body = req.body || {};
  const ticker = String(body.ticker || '').trim().toUpperCase();
  if (!ticker) return res.status(400).json({ error: 'Ticker is required.' });

  const item = {
    id: crypto.randomUUID(),
    ticker,
    name: String(body.name || '').trim() || ticker,
    shares: parseOptionalNumber(body.shares),
    avgCost: parseOptionalNumber(body.avgCost),
    currency: String(body.currency || (ticker.endsWith('.ST') ? 'SEK' : 'USD')).toUpperCase(),
    nextEarningsDate: body.nextEarningsDate ? String(body.nextEarningsDate).slice(0, 10) : null,
    notes: typeof body.notes === 'string' ? body.notes.trim() : '',
  };

  store.portfolio.push(item);
  saveStore(store);
  res.json({ item, portfolio: store.portfolio });
});

app.put('/api/portfolio/:id', (req, res) => {
  const store = ensureStore();
  const idx = store.portfolio.findIndex((p) => p.id === req.params.id);
  if (idx < 0) return res.status(404).json({ error: 'Position not found.' });
  const body = req.body || {};
  const ticker = body.ticker ? String(body.ticker).trim().toUpperCase() : store.portfolio[idx].ticker;
  store.portfolio[idx] = {
    ...store.portfolio[idx],
    ticker,
    name: body.name !== undefined ? String(body.name).trim() || ticker : store.portfolio[idx].name,
    shares: body.shares !== undefined ? parseOptionalNumber(body.shares) : store.portfolio[idx].shares,
    avgCost: body.avgCost !== undefined ? parseOptionalNumber(body.avgCost) : store.portfolio[idx].avgCost,
    currency: body.currency ? String(body.currency).toUpperCase() : store.portfolio[idx].currency,
    nextEarningsDate:
      body.nextEarningsDate !== undefined
        ? body.nextEarningsDate
          ? String(body.nextEarningsDate).slice(0, 10)
          : null
        : store.portfolio[idx].nextEarningsDate ?? null,
    notes: body.notes !== undefined ? String(body.notes).trim() : store.portfolio[idx].notes,
  };
  saveStore(store);
  res.json({ item: store.portfolio[idx], portfolio: store.portfolio });
});

app.delete('/api/portfolio/:id', (req, res) => {
  const store = ensureStore();
  store.portfolio = store.portfolio.filter((p) => p.id !== req.params.id);
  saveStore(store);
  res.json({ portfolio: store.portfolio });
});

// Watchlist CRUD
app.post('/api/watchlist', (req, res) => {
  const store = ensureStore();
  const body = req.body || {};
  const ticker = String(body.ticker || '').trim().toUpperCase();
  if (!ticker) return res.status(400).json({ error: 'Ticker is required.' });

  const item = {
    id: crypto.randomUUID(),
    ticker,
    name: String(body.name || '').trim() || ticker,
    targetPrice: parseOptionalNumber(body.targetPrice),
    currency: String(body.currency || (ticker.endsWith('.ST') ? 'SEK' : 'USD')).toUpperCase(),
    nextEarningsDate: body.nextEarningsDate ? String(body.nextEarningsDate).slice(0, 10) : null,
    notes: typeof body.notes === 'string' ? body.notes.trim() : '',
  };

  store.watchlist.push(item);
  saveStore(store);
  res.json({ item, watchlist: store.watchlist });
});

app.put('/api/watchlist/:id', (req, res) => {
  const store = ensureStore();
  const idx = store.watchlist.findIndex((w) => w.id === req.params.id);
  if (idx < 0) return res.status(404).json({ error: 'Watchlist item not found.' });
  const body = req.body || {};
  const ticker = body.ticker ? String(body.ticker).trim().toUpperCase() : store.watchlist[idx].ticker;
  store.watchlist[idx] = {
    ...store.watchlist[idx],
    ticker,
    name: body.name !== undefined ? String(body.name).trim() || ticker : store.watchlist[idx].name,
    targetPrice:
      body.targetPrice !== undefined
        ? parseOptionalNumber(body.targetPrice)
        : store.watchlist[idx].targetPrice,
    currency: body.currency ? String(body.currency).toUpperCase() : store.watchlist[idx].currency,
    nextEarningsDate:
      body.nextEarningsDate !== undefined
        ? body.nextEarningsDate
          ? String(body.nextEarningsDate).slice(0, 10)
          : null
        : store.watchlist[idx].nextEarningsDate ?? null,
    notes: body.notes !== undefined ? String(body.notes).trim() : store.watchlist[idx].notes,
  };
  saveStore(store);
  res.json({ item: store.watchlist[idx], watchlist: store.watchlist });
});

app.delete('/api/watchlist/:id', (req, res) => {
  const store = ensureStore();
  store.watchlist = store.watchlist.filter((w) => w.id !== req.params.id);
  saveStore(store);
  res.json({ watchlist: store.watchlist });
});

// Live stock quotes + earnings dates for portfolio & watchlist
app.post('/api/market/quotes', async (req, res) => {
  try {
    const store = ensureStore();
    const reqTickers = Array.isArray(req.body?.tickers) ? req.body.tickers : null;
    const tickers = reqTickers ?? [
      ...store.portfolio.map((p) => p.ticker),
      ...store.watchlist.map((w) => w.ticker),
    ];
    const result = await fetchStockQuotes(tickers, true);
    res.json(result);
  } catch (err) {
    res.status(502).json({ error: err.message || 'Quote fetch failed' });
  }
});

// On-demand 2Y daily history for interactive stock chart drawer
app.get('/api/market/history', async (req, res) => {
  try {
    const symbol = String(req.query?.symbol || '').trim().toUpperCase();
    const range = String(req.query?.range || '2y').trim().toLowerCase();
    if (!symbol) {
      return res.status(400).json({ error: 'symbol query parameter is required.' });
    }
    const data = await fetchSymbolHistory(symbol, range);
    res.json({ ok: true, data });
  } catch (err) {
    res.status(502).json({ ok: false, error: err.message || 'History fetch failed' });
  }
});

// Sync upcoming earnings from Portfolio & Watchlist into Events calendar
app.post('/api/events/sync-earnings', async (_req, res) => {
  try {
    const store = ensureStore();
    const sources = new Map();
    for (const p of store.portfolio) {
      sources.set(p.ticker.toUpperCase(), {
        ticker: p.ticker.toUpperCase(),
        name: p.name,
        source: 'Portfolio',
        manualDate: p.nextEarningsDate || null,
      });
    }
    for (const w of store.watchlist) {
      const key = w.ticker.toUpperCase();
      if (!sources.has(key)) {
        sources.set(key, {
          ticker: key,
          name: w.name,
          source: 'Watchlist',
          manualDate: w.nextEarningsDate || null,
        });
      }
    }

    const tickers = Array.from(sources.keys());
    const quoteRes = tickers.length > 0 ? await fetchStockQuotes(tickers, true) : { quotes: {} };

    let added = 0;
    const found = [];
    const missing = [];

    for (const [ticker, meta] of sources.entries()) {
      const q = quoteRes.quotes?.[ticker];
      const earningsDate = q?.nextEarningsDate || meta.manualDate;
      const displayName = q?.name || meta.name || ticker;

      if (!earningsDate) {
        missing.push(ticker);
        continue;
      }

      found.push({ ticker, date: earningsDate, source: meta.source });
      const title = `${displayName} (${ticker}) Earnings`;
      const exists = store.events.some(
        (e) =>
          e.date === earningsDate &&
          e.type === 'EARNINGS' &&
          (e.title.toUpperCase().includes(ticker) || e.title.toLowerCase() === title.toLowerCase())
      );
      if (!exists) {
        store.events.push({
          id: crypto.randomUUID(),
          date: earningsDate,
          type: 'EARNINGS',
          title,
          impact: meta.source === 'Portfolio' ? 'high' : 'medium',
          notes: `Auto-synced from ${meta.source}`,
        });
        added++;
      }
    }

    const syncedAt = new Date().toISOString();
    store.lastEarningsSyncedAt = syncedAt;
    saveStore(store);
    res.json({ added, found, missing, syncedAt, events: store.events });
  } catch (err) {
    res.status(502).json({ error: err.message || 'Earnings sync failed' });
  }
});

// Market auto-fetch endpoints
app.get('/api/market/indices', async (req, res) => {
  try {
    const forceRefresh = req.query?.refresh === '1' || req.query?.refresh === 'true';
    const result = await fetchHeaderIndices(forceRefresh);
    res.json(result);
  } catch (err) {
    res.status(502).json({ ok: false, error: err.message || 'Index fetch failed' });
  }
});

app.get('/api/market/latest', async (_req, res) => {
  try {
    const result = await fetchLatestMarketData();
    res.json(result);
  } catch (err) {
    res.status(502).json({ ok: false, error: err.message || 'Market fetch failed' });
  }
});

app.get('/api/market/date/:date', async (req, res) => {
  try {
    const result = await fetchMarketDataForDate(req.params.date);
    res.json(result);
  } catch (err) {
    res.status(400).json({ ok: false, error: err.message || 'Historical fetch failed' });
  }
});

// Serve static frontend in production
if (fs.existsSync(DIST_DIR)) {
  app.use(express.static(DIST_DIR));
  app.get('/{*splat}', (_req, res) => {
    res.sendFile(path.join(DIST_DIR, 'index.html'));
  });
}

app.listen(PORT, () => {
  ensureStore();
  console.log(`Stock Journal API listening on http://localhost:${PORT}`);
});
