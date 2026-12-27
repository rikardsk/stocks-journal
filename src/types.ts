export interface JournalEntry {
  id: string;
  date: string; // YYYY-MM-DD
  omx30: number | null;
  portfolioValue: number | null;
  cashFlowKr?: number;
  usdSek: number | null;
  nasdaq: number | null;
  gold: number | null;
  comments: string;
}

export interface ComputedEntry extends JournalEntry {
  monthKey: string; // YYYY-MM
  monthLabel: string; // e.g. "Dec 2026"
  omx30Pct1d: number | null;
  portfolioPct1d: number | null;
  gainKr: number | null;
  usdSekPct1d: number | null;
  nasdaqPct1d: number | null;
  goldPct1d: number | null;
  indexedPortfolio: number | null;
  indexedOmx30: number | null;
  indexedNasdaq: number | null;
  indexedGold: number | null;
}

export type EventType = 'FED' | 'EARNINGS' | 'MACRO' | 'HOLIDAY' | 'DIVIDEND' | 'OTHER';
export type EventImpact = 'high' | 'medium' | 'low';

export interface MarketEvent {
  id: string;
  date: string; // YYYY-MM-DD
  type: EventType;
  title: string;
  impact: EventImpact;
  notes: string;
}

export interface PortfolioItem {
  id: string;
  ticker: string;
  name: string;
  shares: number | null;
  avgCost: number | null;
  currency: string;
  nextEarningsDate?: string | null;
  notes: string;
}

export interface WatchlistItem {
  id: string;
  ticker: string;
  name: string;
  targetPrice: number | null;
  currency: string;
  nextEarningsDate?: string | null;
  notes: string;
}

export interface StockQuote {
  ticker: string;
  name: string;
  exchange?: string | null;
  price: number | null;
  previousClose: number | null;
  changePct: number | null;
  change5yPct?: number | null;
  marketCap: number | null;
  currency: string;
  nextEarningsDate: string | null;
}

export interface StockQuotesResponse {
  fetchedAt: string;
  fxRates: Record<string, number>;
  quotes: Record<string, StockQuote>;
  errors: Record<string, string>;
}

export interface StockHistoryPoint {
  date: string;
  close: number;
  high?: number;
  low?: number;
}

export interface StockHistorySeries {
  symbol: string;
  name: string;
  exchange?: string | null;
  price: number;
  currency: string;
  marketState?: string;
  change1D: number | null;
  change1DPct: number | null;
  change1W: number | null;
  change1WPct: number | null;
  change1M: number | null;
  change1MPct: number | null;
  changeYTD: number | null;
  changeYTDPct: number | null;
  change1Y: number | null;
  change1YPct: number | null;
  dayHigh: number | null;
  dayLow: number | null;
  fiftyTwoWeekHigh: number | null;
  fiftyTwoWeekLow: number | null;
  points: StockHistoryPoint[];
}

export interface JournalStore {
  entries: JournalEntry[];
  events: MarketEvent[];
  portfolio?: PortfolioItem[];
  watchlist?: WatchlistItem[];
  lastEarningsSyncedAt?: string | null;
  isSampleData?: boolean;
  settings?: {
    currency: string;
    benchmarks: string[];
  };
}

export interface MonthlySummary {
  monthKey: string;
  monthLabel: string;
  tradingDays: number;
  startPortfolio: number | null;
  endPortfolio: number | null;
  gainKr: number;
  portfolioPct: number | null;
  omx30Pct: number | null;
  nasdaqPct: number | null;
  alphaVsOmx: number | null;
  winRatePct: number | null;
}

export interface YearlySummary {
  year: string;
  tradingDays: number;
  startPortfolio: number | null;
  endPortfolio: number | null;
  gainKr: number;
  portfolioPct: number | null;
  omx30Pct: number | null;
  nasdaqPct: number | null;
  goldPct: number | null;
  alphaVsOmx: number | null;
  winRatePct: number | null;
}

export interface MarketQuoteItem {
  value: number | null;
  previousClose?: number | null;
  matchedDate?: string;
  marketTime?: string | null;
  ticker: string;
}

export interface MarketFetchResponse {
  ok: boolean;
  partial?: boolean;
  fetchedAt?: string;
  requestedDate?: string;
  data?: {
    omx30?: MarketQuoteItem;
    nasdaq?: MarketQuoteItem;
    usdSek?: MarketQuoteItem;
    gold?: MarketQuoteItem;
  };
  errors?: Record<string, string>;
  error?: string;
}

export interface HeaderIndexHorizons {
  '1W': number | null;
  '1M': number | null;
  YTD: number | null;
  '1Y': number | null;
}

export interface HeaderIndexQuote {
  value: number | null;
  previousClose: number | null;
  change1DPct: number | null;
  horizons?: HeaderIndexHorizons;
  marketTime?: string | null;
  marketState?: string | null;
  ticker: string;
}

export interface HeaderIndicesResponse {
  ok: boolean;
  partial?: boolean;
  cached?: boolean;
  fetchedAt: string;
  data: {
    omx30?: HeaderIndexQuote;
    nasdaq?: HeaderIndexQuote;
    usdSek?: HeaderIndexQuote;
    gold?: HeaderIndexQuote;
  };
  errors?: Record<string, string>;
  error?: string;
}
