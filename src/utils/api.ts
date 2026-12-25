import type {
  HeaderIndicesResponse,
  JournalEntry,
  JournalStore,
  MarketEvent,
  MarketFetchResponse,
  PortfolioItem,
  StockHistorySeries,
  StockQuotesResponse,
  WatchlistItem,
} from '../types';

async function request<T>(url: string, options?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data?.error || `Request failed (${res.status})`);
  }
  return data as T;
}

export const api = {
  getData: () => request<JournalStore>('/api/data'),

  saveEntry: (entry: Partial<JournalEntry>) =>
    request<{ entry: JournalEntry; entries: JournalEntry[] }>('/api/entries', {
      method: 'POST',
      body: JSON.stringify(entry),
    }),

  updateEntry: (id: string, entry: Partial<JournalEntry>) =>
    request<{ entry: JournalEntry; entries: JournalEntry[] }>(`/api/entries/${id}`, {
      method: 'PUT',
      body: JSON.stringify(entry),
    }),

  deleteEntry: (id: string) =>
    request<{ entries: JournalEntry[] }>(`/api/entries/${id}`, {
      method: 'DELETE',
    }),

  clearEntries: () =>
    request<{ entries: JournalEntry[] }>('/api/entries', {
      method: 'DELETE',
    }),

  bulkImportEntries: (entries: Partial<JournalEntry>[], mode: 'merge' | 'replace' = 'merge') =>
    request<{ added: number; updated: number; entries: JournalEntry[] }>('/api/entries/bulk', {
      method: 'POST',
      body: JSON.stringify({ entries, mode }),
    }),

  createEvent: (event: Omit<MarketEvent, 'id'>) =>
    request<{ event: MarketEvent; events: MarketEvent[] }>('/api/events', {
      method: 'POST',
      body: JSON.stringify(event),
    }),

  deleteEvent: (id: string) =>
    request<{ events: MarketEvent[] }>(`/api/events/${id}`, {
      method: 'DELETE',
    }),

  seedMacroEvents: () =>
    request<{ added: number; events: MarketEvent[] }>('/api/events/seed-macro', {
      method: 'POST',
    }),

  seedHolidayEvents: () =>
    request<{ added: number; events: MarketEvent[] }>('/api/events/seed-holidays', {
      method: 'POST',
    }),

  syncEarningsEvents: () =>
    request<{
      added: number;
      found: Array<{ ticker: string; date: string; source: string }>;
      missing: string[];
      syncedAt?: string;
      events: MarketEvent[];
    }>('/api/events/sync-earnings', {
      method: 'POST',
    }),

  addPortfolioItem: (item: Partial<PortfolioItem>) =>
    request<{ item: PortfolioItem; portfolio: PortfolioItem[] }>('/api/portfolio', {
      method: 'POST',
      body: JSON.stringify(item),
    }),

  updatePortfolioItem: (id: string, item: Partial<PortfolioItem>) =>
    request<{ item: PortfolioItem; portfolio: PortfolioItem[] }>(`/api/portfolio/${id}`, {
      method: 'PUT',
      body: JSON.stringify(item),
    }),

  deletePortfolioItem: (id: string) =>
    request<{ portfolio: PortfolioItem[] }>(`/api/portfolio/${id}`, {
      method: 'DELETE',
    }),

  addWatchlistItem: (item: Partial<WatchlistItem>) =>
    request<{ item: WatchlistItem; watchlist: WatchlistItem[] }>('/api/watchlist', {
      method: 'POST',
      body: JSON.stringify(item),
    }),

  updateWatchlistItem: (id: string, item: Partial<WatchlistItem>) =>
    request<{ item: WatchlistItem; watchlist: WatchlistItem[] }>(`/api/watchlist/${id}`, {
      method: 'PUT',
      body: JSON.stringify(item),
    }),

  deleteWatchlistItem: (id: string) =>
    request<{ watchlist: WatchlistItem[] }>(`/api/watchlist/${id}`, {
      method: 'DELETE',
    }),

  fetchStockQuotes: (tickers?: string[]) =>
    request<StockQuotesResponse>('/api/market/quotes', {
      method: 'POST',
      body: JSON.stringify(tickers ? { tickers } : {}),
    }),

  fetchStockHistory: (symbol: string, range = '2y') =>
    request<{ ok: boolean; data: StockHistorySeries }>(
      `/api/market/history?symbol=${encodeURIComponent(symbol)}&range=${encodeURIComponent(range)}`
    ),

  fetchHeaderIndices: (forceRefresh = false) =>
    request<HeaderIndicesResponse>(
      `/api/market/indices${forceRefresh ? '?refresh=1' : ''}`
    ),

  fetchLatestMarket: () => request<MarketFetchResponse>('/api/market/latest'),

  fetchMarketForDate: (date: string) =>
    request<MarketFetchResponse>(`/api/market/date/${encodeURIComponent(date)}`),
};
