import React, { useEffect, useMemo, useState } from 'react';
import {
  RefreshCw,
  Plus,
  Pencil,
  Trash2,
  CalendarPlus,
  Sparkles,
  ArrowUpRight,
  X,
  Check,
  Briefcase,
  Eye,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  ChevronDown,
  Clock,
} from 'lucide-react';
import type { MarketEvent, PortfolioItem, StockQuote, WatchlistItem } from '../types';
import { api } from '../utils/api';
import {
  formatKr,
  formatNum,
  formatPct,
  formatSyncTimestamp,
  formatSyncTimestampFull,
} from '../utils/calculations';
import { StockChartDrawer, type StockChartTarget } from './StockChartDrawer';

interface PortfolioViewProps {
  portfolio: PortfolioItem[];
  watchlist: WatchlistItem[];
  onPortfolioChange: (items: PortfolioItem[]) => void;
  onWatchlistChange: (items: WatchlistItem[]) => void;
  onEventsChange: (events: MarketEvent[]) => void;
  lastEarningsSyncedAt?: string | null;
  onEarningsSynced?: (timestamp: string) => void;
}

function pctTone(val: number | null) {
  if (val === null) return 'text-[#7C848D] dark:text-[#636C7A]';
  if (val > 0) return 'text-[#0D7A5F] dark:text-[#34D399]';
  if (val < 0) return 'text-[#C23B2B] dark:text-[#F87171]';
  return 'text-[#535B63] dark:text-[#9AA4B2]';
}

function currencySymbol(cur: string) {
  if (cur === 'SEK') return ' kr';
  if (cur === 'USD') return '$';
  if (cur === 'EUR') return '€';
  return ` ${cur}`;
}

function formatNativePrice(val: number | null | undefined, cur: string) {
  if (val === null || val === undefined || Number.isNaN(val)) return '—';
  if (cur === 'USD' || cur === 'EUR') return `${currencySymbol(cur)}${formatNum(val, 2)}`;
  return `${formatNum(val, 2)}${currencySymbol(cur)}`;
}

function formatMarketCap(val: number | null | undefined, cur: string) {
  if (val === null || val === undefined || Number.isNaN(val) || val <= 0) return '—';
  let formatted: string;
  if (val >= 1e12) {
    formatted = `${formatNum(val / 1e12, 2)}T`;
  } else if (val >= 1e9) {
    formatted = `${formatNum(val / 1e9, val >= 100e9 ? 1 : 2)}B`;
  } else if (val >= 1e6) {
    formatted = `${formatNum(val / 1e6, val >= 100e6 ? 0 : 1)}M`;
  } else {
    formatted = formatNum(val, 0);
  }
  if (cur === 'USD' || cur === 'EUR') return `${currencySymbol(cur)}${formatted}`;
  return `${formatted}${currencySymbol(cur)}`;
}

export const PortfolioView: React.FC<PortfolioViewProps> = ({
  portfolio,
  watchlist,
  onPortfolioChange,
  onWatchlistChange,
  onEventsChange,
  lastEarningsSyncedAt,
  onEarningsSynced,
}) => {
  const [quotes, setQuotes] = useState<Record<string, StockQuote>>({});
  const [fxRates, setFxRates] = useState<Record<string, number>>({ SEK: 1, USD: 10.5, EUR: 11.4 });
  const [quotesSyncedAt, setQuotesSyncedAt] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [syncingEarnings, setSyncingEarnings] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err' | 'info'; text: string } | null>(
    null
  );
  const [chartTarget, setChartTarget] = useState<StockChartTarget | null>(null);
  const [portfolioCollapsed, setPortfolioCollapsed] = useState<boolean>(() => {
    try {
      return localStorage.getItem('stock-journal-portfolio-collapsed') === 'true';
    } catch {
      return false;
    }
  });
  const [watchlistCollapsed, setWatchlistCollapsed] = useState<boolean>(() => {
    try {
      return localStorage.getItem('stock-journal-watchlist-collapsed') === 'true';
    } catch {
      return false;
    }
  });

  const togglePortfolioCollapsed = () => {
    setPortfolioCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('stock-journal-portfolio-collapsed', String(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  const toggleWatchlistCollapsed = () => {
    setWatchlistCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('stock-journal-watchlist-collapsed', String(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  // Portfolio form state
  const [editingPosId, setEditingPosId] = useState<string | null>(null);
  const [posTicker, setPosTicker] = useState('');
  const [posName, setPosName] = useState('');
  const [posShares, setPosShares] = useState('');
  const [posAvgCost, setPosAvgCost] = useState('');
  const [posCurrency, setPosCurrency] = useState('SEK');
  const [posEarnings, setPosEarnings] = useState('');
  const [posNotes, setPosNotes] = useState('');

  // Watchlist form state
  const [editingWatchId, setEditingWatchId] = useState<string | null>(null);
  const [wlTicker, setWlTicker] = useState('');
  const [wlName, setWlName] = useState('');
  const [wlTarget, setWlTarget] = useState('');
  const [wlCurrency, setWlCurrency] = useState('SEK');
  const [wlEarnings, setWlEarnings] = useState('');
  const [wlNotes, setWlNotes] = useState('');

  // Sorting state
  type PosSortKey =
    | 'ticker'
    | 'exchange'
    | 'shares'
    | 'avgCost'
    | 'livePrice'
    | 'changePct'
    | 'change5yPct'
    | 'marketCap'
    | 'marketValueSek'
    | 'weightPct'
    | 'pnlSek'
    | 'nextEarnings';
  type WlSortKey =
    | 'ticker'
    | 'exchange'
    | 'livePrice'
    | 'changePct'
    | 'change5yPct'
    | 'marketCap'
    | 'targetPrice'
    | 'distPct'
    | 'nextEarnings'
    | 'notes';

  const [posSortKey, setPosSortKey] = useState<PosSortKey>('marketValueSek');
  const [posSortDir, setPosSortDir] = useState<'asc' | 'desc'>('desc');
  const [wlSortKey, setWlSortKey] = useState<WlSortKey>('ticker');
  const [wlSortDir, setWlSortDir] = useState<'asc' | 'desc'>('asc');

  const handlePosSort = (key: PosSortKey) => {
    if (posSortKey === key) {
      setPosSortDir((d) => (d === 'desc' ? 'asc' : 'desc'));
    } else {
      setPosSortKey(key);
      setPosSortDir(key === 'ticker' || key === 'exchange' || key === 'nextEarnings' ? 'asc' : 'desc');
    }
  };

  const handleWlSort = (key: WlSortKey) => {
    if (wlSortKey === key) {
      setWlSortDir((d) => (d === 'desc' ? 'asc' : 'desc'));
    } else {
      setWlSortKey(key);
      setWlSortDir(
        key === 'ticker' || key === 'exchange' || key === 'nextEarnings' || key === 'notes' || key === 'distPct'
          ? 'asc'
          : 'desc'
      );
    }
  };

  const allTickersKey = useMemo(
    () =>
      [...portfolio.map((p) => p.ticker), ...watchlist.map((w) => w.ticker)]
        .map((t) => t.toUpperCase())
        .sort()
        .join(','),
    [portfolio, watchlist]
  );

  const handleRefreshQuotes = async (silent = false) => {
    const tickers = Array.from(
      new Set([...portfolio.map((p) => p.ticker), ...watchlist.map((w) => w.ticker)])
    );
    if (tickers.length === 0) return;
    setRefreshing(true);
    if (!silent) setFeedback(null);
    try {
      const res = await api.fetchStockQuotes(tickers);
      setQuotes(res.quotes || {});
      setQuotesSyncedAt(res.fetchedAt || new Date().toISOString());
      if (res.fxRates) {
        setFxRates((prev) => ({ ...prev, ...res.fxRates }));
      }
      if (!silent) {
        const errCount = Object.keys(res.errors || {}).length;
        setFeedback({
          type: errCount > 0 ? 'info' : 'ok',
          text:
            errCount > 0
              ? `Refreshed quotes (${errCount} ticker${errCount > 1 ? 's' : ''} failed: ${Object.keys(res.errors).join(', ')}).`
              : `Synced live prices & earnings dates for ${Object.keys(res.quotes || {}).length} stocks.`,
        });
      }
    } catch (err) {
      if (!silent) {
        setFeedback({
          type: 'err',
          text: err instanceof Error ? err.message : 'Failed to fetch live stock quotes.',
        });
      }
    } finally {
      setRefreshing(false);
    }
  };

  useEffect(() => {
    if (allTickersKey) {
      handleRefreshQuotes(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [allTickersKey]);

  const handleSyncAllEarnings = async () => {
    setSyncingEarnings(true);
    setFeedback(null);
    try {
      const res = await api.syncEarningsEvents();
      onEventsChange(res.events);
      onEarningsSynced?.(res.syncedAt || new Date().toISOString());
      if (res.added > 0) {
        setFeedback({
          type: 'ok',
          text: `Added ${res.added} upcoming earnings event${res.added > 1 ? 's' : ''} to your Events calendar.${
            res.missing.length > 0 ? ` No date published yet for: ${res.missing.join(', ')}.` : ''
          }`,
        });
      } else if (res.found.length > 0) {
        setFeedback({
          type: 'info',
          text: `All ${res.found.length} detected earnings dates are already in your Events calendar.${
            res.missing.length > 0 ? ` Missing: ${res.missing.join(', ')}.` : ''
          }`,
        });
      } else {
        setFeedback({
          type: 'info',
          text: 'No upcoming earnings dates returned by Yahoo Finance right now. You can also enter an Earnings Date manually on any stock.',
        });
      }
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Failed to sync earnings events.',
      });
    } finally {
      setSyncingEarnings(false);
    }
  };

  const handleAddSingleEarningsEvent = async (
    ticker: string,
    name: string,
    date: string,
    source: 'Portfolio' | 'Watchlist'
  ) => {
    try {
      const res = await api.createEvent({
        date,
        type: 'EARNINGS',
        title: `${name || ticker} (${ticker}) Earnings`,
        impact: source === 'Portfolio' ? 'high' : 'medium',
        notes: `Added from ${source}`,
      });
      onEventsChange(res.events);
      setFeedback({
        type: 'ok',
        text: `Added ${ticker} earnings (${date}) to Events & Macro.`,
      });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Failed to add earnings event.',
      });
    }
  };

  // Portfolio computed metrics (converted to SEK)
  const portfolioRows = useMemo(() => {
    const raw = portfolio.map((item) => {
      const q = quotes[item.ticker.toUpperCase()];
      const currency = (q?.currency || item.currency || 'SEK').toUpperCase();
      const fx = fxRates[currency] ?? 1;
      const livePrice = q?.price ?? null;
      const hasShares = item.shares !== null && item.shares > 0;
      const hasCost = item.avgCost !== null && item.avgCost > 0;
      const priceForVal = livePrice ?? (hasCost ? item.avgCost : null);
      const marketValueSek =
        hasShares && priceForVal !== null ? (item.shares as number) * priceForVal * fx : null;
      const costBasisSek =
        hasShares && hasCost ? (item.shares as number) * (item.avgCost as number) * fx : null;
      const pnlSek =
        livePrice !== null && marketValueSek !== null && costBasisSek !== null
          ? marketValueSek - costBasisSek
          : null;
      const pnlPct =
        livePrice !== null && hasCost
          ? ((livePrice - (item.avgCost as number)) / (item.avgCost as number)) * 100
          : null;
      const nextEarnings = item.nextEarningsDate || q?.nextEarningsDate || null;
      const marketCap = q?.marketCap ?? null;
      const marketCapSek = marketCap !== null ? marketCap * fx : null;

      return {
        item,
        quote: q,
        exchange: q?.exchange ?? null,
        currency,
        livePrice,
        changePct: q?.changePct ?? null,
        change5yPct: q?.change5yPct ?? null,
        marketCap,
        marketCapSek,
        marketValueSek,
        costBasisSek,
        pnlSek,
        pnlPct,
        nextEarnings,
      };
    });

    const valuedRows = raw.filter((r) => r.marketValueSek !== null);
    const totalValueSek =
      valuedRows.length > 0 ? valuedRows.reduce((s, r) => s + (r.marketValueSek ?? 0), 0) : null;
    const costRows = raw.filter((r) => r.costBasisSek !== null);
    const totalCostSek =
      costRows.length > 0 ? costRows.reduce((s, r) => s + (r.costBasisSek ?? 0), 0) : null;
    const pnlRows = raw.filter((r) => r.pnlSek !== null);
    const totalPnlSek =
      pnlRows.length > 0 ? pnlRows.reduce((s, r) => s + (r.pnlSek ?? 0), 0) : null;
    const totalPnlPct =
      totalPnlSek !== null && totalCostSek && totalCostSek > 0
        ? (totalPnlSek / totalCostSek) * 100
        : null;

    const withWeights = raw.map((r) => ({
      ...r,
      weightPct:
        totalValueSek && totalValueSek > 0 && r.marketValueSek !== null
          ? (r.marketValueSek / totalValueSek) * 100
          : null,
    }));

    const mult = posSortDir === 'asc' ? 1 : -1;
    const sorted = [...withWeights].sort((a, b) => {
      const getVal = (row: (typeof withWeights)[number]): string | number | null => {
        switch (posSortKey) {
          case 'ticker':
            return row.item.ticker;
          case 'exchange':
            return row.exchange;
          case 'shares':
            return row.item.shares;
          case 'avgCost':
            return row.item.avgCost;
          case 'livePrice':
            return row.livePrice;
          case 'changePct':
            return row.changePct;
          case 'change5yPct':
            return row.change5yPct;
          case 'marketCap':
            return row.marketCapSek;
          case 'marketValueSek':
            return row.marketValueSek;
          case 'weightPct':
            return row.weightPct;
          case 'pnlSek':
            return row.pnlSek;
          case 'nextEarnings':
            return row.nextEarnings;
        }
      };
      const va = getVal(a);
      const vb = getVal(b);
      const aEmpty = va === null || va === undefined || va === '';
      const bEmpty = vb === null || vb === undefined || vb === '';
      if (aEmpty && bEmpty) return a.item.ticker.localeCompare(b.item.ticker);
      if (aEmpty) return 1;
      if (bEmpty) return -1;
      if (typeof va === 'number' && typeof vb === 'number') {
        if (va !== vb) return (va - vb) * mult;
        return a.item.ticker.localeCompare(b.item.ticker);
      }
      return String(va).localeCompare(String(vb)) * mult;
    });

    return {
      rows: sorted,
      totalValueSek,
      totalCostSek,
      totalPnlSek,
      totalPnlPct,
    };
  }, [portfolio, quotes, fxRates, posSortKey, posSortDir]);

  const watchlistRows = useMemo(() => {
    const mapped = watchlist.map((w) => {
      const q = quotes[w.ticker.toUpperCase()];
      const cur = (q?.currency || w.currency || 'SEK').toUpperCase();
      const fx = fxRates[cur] ?? 1;
      const livePrice = q?.price ?? null;
      const marketCap = q?.marketCap ?? null;
      const marketCapSek = marketCap !== null ? marketCap * fx : null;
      const distPct =
        livePrice !== null && w.targetPrice !== null && w.targetPrice > 0
          ? ((livePrice - w.targetPrice) / w.targetPrice) * 100
          : null;
      const nextEarnings = w.nextEarningsDate || q?.nextEarningsDate || null;
      return {
        item: w,
        quote: q,
        exchange: q?.exchange ?? null,
        currency: cur,
        livePrice,
        changePct: q?.changePct ?? null,
        change5yPct: q?.change5yPct ?? null,
        marketCap,
        marketCapSek,
        distPct,
        nextEarnings,
      };
    });

    const mult = wlSortDir === 'asc' ? 1 : -1;
    return [...mapped].sort((a, b) => {
      const getVal = (row: (typeof mapped)[number]): string | number | null => {
        switch (wlSortKey) {
          case 'ticker':
            return row.item.ticker;
          case 'exchange':
            return row.exchange;
          case 'livePrice':
            return row.livePrice;
          case 'changePct':
            return row.changePct;
          case 'change5yPct':
            return row.change5yPct;
          case 'marketCap':
            return row.marketCapSek;
          case 'targetPrice':
            return row.item.targetPrice;
          case 'distPct':
            return row.distPct;
          case 'nextEarnings':
            return row.nextEarnings;
          case 'notes':
            return row.item.notes || null;
        }
      };
      const va = getVal(a);
      const vb = getVal(b);
      const aEmpty = va === null || va === undefined || va === '';
      const bEmpty = vb === null || vb === undefined || vb === '';
      if (aEmpty && bEmpty) return a.item.ticker.localeCompare(b.item.ticker);
      if (aEmpty) return 1;
      if (bEmpty) return -1;
      if (typeof va === 'number' && typeof vb === 'number') {
        if (va !== vb) return (va - vb) * mult;
        return a.item.ticker.localeCompare(b.item.ticker);
      }
      return String(va).localeCompare(String(vb)) * mult;
    });
  }, [watchlist, quotes, fxRates, wlSortKey, wlSortDir]);

  const SortButton: React.FC<{
    active: boolean;
    dir: 'asc' | 'desc';
    label: string;
    align?: 'left' | 'right';
    onClick: () => void;
    className?: string;
  }> = ({ active, dir, label, align = 'right', onClick, className = '' }) => (
    <th
      aria-sort={active ? (dir === 'asc' ? 'ascending' : 'descending') : 'none'}
      className={`font-semibold whitespace-nowrap select-none ${
        align === 'left' ? 'text-left' : 'text-right'
      } ${className}`}
    >
      <button
        type="button"
        onClick={onClick}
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
          dir === 'asc' ? (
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

  // Portfolio form handlers
  const resetPosForm = () => {
    setEditingPosId(null);
    setPosTicker('');
    setPosName('');
    setPosShares('');
    setPosAvgCost('');
    setPosCurrency('SEK');
    setPosEarnings('');
    setPosNotes('');
  };

  const handleSavePosition = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!posTicker.trim()) return;
    const payload = {
      ticker: posTicker.trim().toUpperCase(),
      name: posName.trim(),
      shares: posShares === '' ? null : Number(posShares),
      avgCost: posAvgCost === '' ? null : Number(posAvgCost),
      currency: posCurrency,
      nextEarningsDate: posEarnings || null,
      notes: posNotes.trim(),
    };
    const res = editingPosId
      ? await api.updatePortfolioItem(editingPosId, payload)
      : await api.addPortfolioItem(payload);
    onPortfolioChange(res.portfolio);
    resetPosForm();
  };

  const handleEditPosition = (p: PortfolioItem) => {
    setEditingPosId(p.id);
    setPosTicker(p.ticker);
    setPosName(p.name);
    setPosShares(p.shares !== null && p.shares !== undefined ? String(p.shares) : '');
    setPosAvgCost(p.avgCost !== null && p.avgCost !== undefined ? String(p.avgCost) : '');
    setPosCurrency(p.currency || 'SEK');
    setPosEarnings(p.nextEarningsDate || '');
    setPosNotes(p.notes || '');
  };

  const handleDeletePosition = async (id: string) => {
    const res = await api.deletePortfolioItem(id);
    onPortfolioChange(res.portfolio);
    if (editingPosId === id) resetPosForm();
  };

  // Watchlist form handlers
  const resetWlForm = () => {
    setEditingWatchId(null);
    setWlTicker('');
    setWlName('');
    setWlTarget('');
    setWlCurrency('SEK');
    setWlEarnings('');
    setWlNotes('');
  };

  const handleSaveWatchlist = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!wlTicker.trim()) return;
    const payload = {
      ticker: wlTicker.trim().toUpperCase(),
      name: wlName.trim(),
      targetPrice: wlTarget === '' ? null : Number(wlTarget),
      currency: wlCurrency,
      nextEarningsDate: wlEarnings || null,
      notes: wlNotes.trim(),
    };
    const res = editingWatchId
      ? await api.updateWatchlistItem(editingWatchId, payload)
      : await api.addWatchlistItem(payload);
    onWatchlistChange(res.watchlist);
    resetWlForm();
  };

  const handleEditWatchlist = (w: WatchlistItem) => {
    setEditingWatchId(w.id);
    setWlTicker(w.ticker);
    setWlName(w.name);
    setWlTarget(w.targetPrice !== null ? String(w.targetPrice) : '');
    setWlCurrency(w.currency || 'SEK');
    setWlEarnings(w.nextEarningsDate || '');
    setWlNotes(w.notes || '');
  };

  const handleDeleteWatchlist = async (id: string) => {
    const res = await api.deleteWatchlistItem(id);
    onWatchlistChange(res.watchlist);
    if (editingWatchId === id) resetWlForm();
  };

  const handlePromoteToPortfolio = (w: WatchlistItem) => {
    const q = quotes[w.ticker.toUpperCase()];
    setPortfolioCollapsed(false);
    try {
      localStorage.setItem('stock-journal-portfolio-collapsed', 'false');
    } catch {
      // ignore storage errors
    }
    setEditingPosId(null);
    setPosTicker(w.ticker);
    setPosName(q?.name || w.name);
    setPosShares('');
    setPosAvgCost(q?.price ? String(q.price) : w.targetPrice ? String(w.targetPrice) : '');
    setPosCurrency(q?.currency || w.currency || 'SEK');
    setPosEarnings(w.nextEarningsDate || q?.nextEarningsDate || '');
    setPosNotes(w.notes || '');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const inputCls =
    'w-full bg-[#F7F6F2] dark:bg-[#1D212A] border border-[#E4E1D8] dark:border-[#2C3240] rounded-md px-2.5 py-1.5 text-xs text-[#14171A] dark:text-[#ECEFF4] placeholder:text-[#9AA1A9] dark:placeholder:text-[#636C7A] focus:outline-none focus:bg-white dark:focus:bg-[#161920] focus:border-[#0D7A5F] dark:focus:border-[#34D399] tabular-nums';

  return (
    <div className="space-y-5">
      {/* Top Portfolio Overview & Actions */}
      <div className="bg-white dark:bg-[#161920] border border-[#E4E1D8] dark:border-[#282D38] rounded-lg px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
          <div>
            <div className="text-[10px] font-medium uppercase tracking-wider text-[#7C848D] dark:text-[#727C8A]">
              Holdings Value (SEK)
            </div>
            <div className="text-base font-semibold text-[#14171A] dark:text-[#ECEFF4] tabular-nums">
              {formatKr(portfolioRows.totalValueSek)}
            </div>
          </div>
          <div>
            <div className="text-[10px] font-medium uppercase tracking-wider text-[#7C848D] dark:text-[#727C8A]">
              Unrealized P&amp;L
            </div>
            <div
              className={`text-sm font-semibold tabular-nums ${pctTone(portfolioRows.totalPnlSek)}`}
            >
              {formatKr(portfolioRows.totalPnlSek, true)} ({formatPct(portfolioRows.totalPnlPct)})
            </div>
          </div>
          <div className="text-xs text-[#7C848D] dark:text-[#727C8A] tabular-nums">
            FX: USD/SEK <strong className="text-[#14171A] dark:text-[#ECEFF4]">{formatNum(fxRates.USD, 2)}</strong>
            {' · '}EUR/SEK <strong className="text-[#14171A] dark:text-[#ECEFF4]">{formatNum(fxRates.EUR, 2)}</strong>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {(quotesSyncedAt || lastEarningsSyncedAt) && (
            <span
              className="inline-flex items-center gap-1 text-[11px] text-[#7C848D] dark:text-[#727C8A] tabular-nums mr-1"
              title={[
                quotesSyncedAt ? `Quotes synced: ${formatSyncTimestampFull(quotesSyncedAt)}` : '',
                lastEarningsSyncedAt
                  ? `Earnings synced: ${formatSyncTimestampFull(lastEarningsSyncedAt)}`
                  : '',
              ]
                .filter(Boolean)
                .join(' · ')}
            >
              <Clock className="w-3 h-3 shrink-0" />
              Last synced {formatSyncTimestamp(quotesSyncedAt || lastEarningsSyncedAt)}
            </span>
          )}

          <button
            type="button"
            onClick={() => handleRefreshQuotes(false)}
            disabled={refreshing}
            className="inline-flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded-md border border-[#E4E1D8] dark:border-[#2C3240] bg-white dark:bg-[#1D212A] hover:bg-[#F7F6F2] dark:hover:bg-[#252A36] text-[#14171A] dark:text-[#ECEFF4] cursor-pointer disabled:opacity-60"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            {refreshing ? 'Refreshing…' : 'Refresh Live Quotes'}
          </button>

          <button
            type="button"
            onClick={handleSyncAllEarnings}
            disabled={syncingEarnings}
            className="inline-flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded-md bg-[#1D4ED8]/10 dark:bg-[#60A5FA]/15 text-[#1D4ED8] dark:text-[#60A5FA] hover:bg-[#1D4ED8]/15 dark:hover:bg-[#60A5FA]/20 border border-[#1D4ED8]/20 dark:border-[#60A5FA]/30 cursor-pointer disabled:opacity-60"
          >
            <Sparkles className="w-3.5 h-3.5" />
            {syncingEarnings ? 'Syncing…' : 'Sync Portfolio & Watchlist Earnings'}
          </button>
        </div>
      </div>

      {feedback && (
        <div
          className={`text-xs px-3.5 py-2 rounded-lg flex items-center justify-between ${
            feedback.type === 'ok'
              ? 'bg-[#0D7A5F]/10 dark:bg-[#34D399]/15 text-[#0D7A5F] dark:text-[#34D399]'
              : feedback.type === 'err'
              ? 'bg-[#C23B2B]/10 dark:bg-[#F87171]/15 text-[#C23B2B] dark:text-[#F87171]'
              : 'bg-[#A86B0A]/10 dark:bg-[#F59E0B]/15 text-[#A86B0A] dark:text-[#F59E0B]'
          }`}
        >
          <span>{feedback.text}</span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="opacity-70 hover:opacity-100 ml-2 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* PORTFOLIO SECTION */}
      <div className="bg-white dark:bg-[#161920] border border-[#E4E1D8] dark:border-[#282D38] rounded-lg overflow-hidden">
        <div
          className={`px-4 py-3 ${
            portfolioCollapsed ? '' : 'border-b border-[#E4E1D8] dark:border-[#282D38]'
          } bg-[#FAF9F6] dark:bg-[#1A1E26] flex flex-wrap items-center justify-between gap-2`}
        >
          <div className="flex items-center gap-2">
            <Briefcase className="w-4 h-4 text-[#0D7A5F] dark:text-[#34D399]" />
            <h2 className="text-sm font-semibold text-[#14171A] dark:text-[#ECEFF4]">
              My Portfolio ({portfolio.length})
            </h2>
          </div>
          <div className="flex items-center gap-3">
            {!portfolioCollapsed && (
              <span className="hidden sm:inline text-[11px] text-[#7C848D] dark:text-[#727C8A]">
                Tip: Use <code className="bg-[#F1EFE9] dark:bg-[#232834] px-1 rounded">.ST</code> for Stockholm stocks (e.g. INVE-B.ST, ATCO-A.ST)
              </span>
            )}
            <button
              type="button"
              onClick={togglePortfolioCollapsed}
              aria-expanded={!portfolioCollapsed}
              aria-controls="portfolio-panel-content"
              aria-label={portfolioCollapsed ? 'Expand portfolio panel' : 'Collapse portfolio panel'}
              className="inline-flex items-center justify-center w-7 h-7 rounded-md border border-[#E4E1D8] dark:border-[#2C3240] bg-white dark:bg-[#1D212A] hover:bg-[#F7F6F2] dark:hover:bg-[#252A36] text-[#535B63] dark:text-[#9AA4B2] hover:text-[#14171A] dark:hover:text-[#ECEFF4] transition-colors cursor-pointer shrink-0"
              title={portfolioCollapsed ? 'Expand portfolio panel' : 'Collapse portfolio panel'}
            >
              <ChevronDown
                className={`w-4 h-4 transition-transform duration-150 ${
                  portfolioCollapsed ? '' : 'rotate-180'
                }`}
              />
            </button>
          </div>
        </div>

        {!portfolioCollapsed && (
          <div id="portfolio-panel-content">
        {/* Add / Edit Position Form */}
        <form
          onSubmit={handleSavePosition}
          className="p-3.5 border-b border-[#EEECE5] dark:border-[#232833] bg-[#FDFCFA] dark:bg-[#181C24]"
        >
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-12 gap-2">
            <div className="lg:col-span-2">
              <input
                type="text"
                required
                placeholder="Ticker (e.g. NVDA)"
                value={posTicker}
                onChange={(e) => {
                  const v = e.target.value.toUpperCase();
                  setPosTicker(v);
                  if (v.endsWith('.ST')) setPosCurrency('SEK');
                }}
                className={`${inputCls} font-medium uppercase`}
              />
            </div>
            <div className="lg:col-span-2">
              <input
                type="text"
                placeholder="Name (optional)"
                value={posName}
                onChange={(e) => setPosName(e.target.value)}
                className={inputCls}
              />
            </div>
            <div className="lg:col-span-1">
              <input
                type="number"
                step="any"
                placeholder="Shares (opt)"
                value={posShares}
                onChange={(e) => setPosShares(e.target.value)}
                className={inputCls}
              />
            </div>
            <div className="lg:col-span-2">
              <input
                type="number"
                step="any"
                placeholder="Avg Cost (optional)"
                value={posAvgCost}
                onChange={(e) => setPosAvgCost(e.target.value)}
                className={inputCls}
              />
            </div>
            <div className="lg:col-span-1">
              <select
                value={posCurrency}
                onChange={(e) => setPosCurrency(e.target.value)}
                className={inputCls}
              >
                <option value="SEK">SEK</option>
                <option value="USD">USD</option>
                <option value="EUR">EUR</option>
              </select>
            </div>
            <div className="lg:col-span-2">
              <input
                type="date"
                title="Optional manual next earnings date"
                value={posEarnings}
                onChange={(e) => setPosEarnings(e.target.value)}
                className={inputCls}
              />
            </div>
            <div className="col-span-2 sm:col-span-4 lg:col-span-2 flex items-center gap-1.5">
              <button
                type="submit"
                className="flex-1 inline-flex items-center justify-center gap-1 bg-[#14171A] hover:bg-[#272D33] dark:bg-[#ECEFF4] dark:hover:bg-white text-white dark:text-[#0F1115] text-xs font-medium py-1.5 px-3 rounded-md cursor-pointer"
              >
                {editingPosId ? <Check className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
                {editingPosId ? 'Update' : 'Add Stock'}
              </button>
              {editingPosId && (
                <button
                  type="button"
                  onClick={resetPosForm}
                  className="p-1.5 rounded-md border border-[#E4E1D8] dark:border-[#2C3240] text-[#535B63] dark:text-[#9AA4B2] cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
            <div className="col-span-2 sm:col-span-4 lg:col-span-12">
              <input
                type="text"
                placeholder="Thesis / notes (optional)…"
                value={posNotes}
                onChange={(e) => setPosNotes(e.target.value)}
                className={inputCls}
              />
            </div>
          </div>
        </form>

        {/* Portfolio Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-xs border-collapse">
            <thead>
              <tr className="bg-[#F7F6F2] dark:bg-[#1D212A] border-b border-[#E4E1D8] dark:border-[#282D38] text-[11px] uppercase tracking-wider">
                <SortButton active={posSortKey === 'ticker'} dir={posSortDir} label="Stock" align="left" onClick={() => handlePosSort('ticker')} className="pl-1" />
                <SortButton active={posSortKey === 'exchange'} dir={posSortDir} label="Exchange" align="left" onClick={() => handlePosSort('exchange')} />
                <SortButton active={posSortKey === 'shares'} dir={posSortDir} label="Shares" onClick={() => handlePosSort('shares')} />
                <SortButton active={posSortKey === 'avgCost'} dir={posSortDir} label="Avg Cost" onClick={() => handlePosSort('avgCost')} />
                <SortButton active={posSortKey === 'livePrice'} dir={posSortDir} label="Live Price" onClick={() => handlePosSort('livePrice')} />
                <SortButton active={posSortKey === 'changePct'} dir={posSortDir} label="1D %" onClick={() => handlePosSort('changePct')} />
                <SortButton active={posSortKey === 'change5yPct'} dir={posSortDir} label="5Y %" onClick={() => handlePosSort('change5yPct')} />
                <SortButton active={posSortKey === 'marketCap'} dir={posSortDir} label="Market Cap" onClick={() => handlePosSort('marketCap')} />
                <SortButton active={posSortKey === 'marketValueSek'} dir={posSortDir} label="Value (Kr)" onClick={() => handlePosSort('marketValueSek')} />
                <SortButton active={posSortKey === 'weightPct'} dir={posSortDir} label="Weight" onClick={() => handlePosSort('weightPct')} />
                <SortButton active={posSortKey === 'pnlSek'} dir={posSortDir} label="P&L" onClick={() => handlePosSort('pnlSek')} />
                <SortButton active={posSortKey === 'nextEarnings'} dir={posSortDir} label="Next Earnings" align="left" onClick={() => handlePosSort('nextEarnings')} />
                <th className="text-right font-semibold px-4 py-2.5 text-[#535B63] dark:text-[#9AA4B2]">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EEECE5] dark:divide-[#232833]">
              {portfolioRows.rows.length === 0 ? (
                <tr>
                  <td
                    colSpan={13}
                    className="px-6 py-8 text-center text-xs text-[#7C848D] dark:text-[#727C8A]"
                  >
                    No holdings added yet. Add your first stock above (e.g. INVE-B.ST or NVDA).
                  </td>
                </tr>
              ) : (
                portfolioRows.rows.map((r) => (
                  <tr
                    key={r.item.id}
                    onClick={(e) => {
                      if ((e.target as HTMLElement).closest('button, a, input')) return;
                      setChartTarget({
                        symbol: r.item.ticker,
                        name: r.quote?.name || r.item.name,
                        exchange: r.exchange,
                        category: 'Portfolio',
                        currency: r.currency,
                        livePrice: r.livePrice,
                        changePct: r.changePct,
                        marketCap: r.marketCap,
                      });
                    }}
                    title="Click to open interactive 2Y chart"
                    className="hover:bg-[#FAF9F5] dark:hover:bg-[#1E222B] transition-colors group cursor-pointer"
                  >
                    <td className="px-4 py-2.5">
                      <div className="font-semibold text-[#14171A] dark:text-[#ECEFF4]">
                        {r.item.ticker}
                      </div>
                      <div className="text-[11px] text-[#7C848D] dark:text-[#727C8A] truncate max-w-[180px]">
                        {r.quote?.name || r.item.name}
                      </div>
                    </td>
                    <td className="px-3 py-2.5 whitespace-nowrap">
                      {r.exchange ? (
                        <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[11px] font-medium bg-[#F1EFE9] dark:bg-[#232834] text-[#535B63] dark:text-[#9AA4B2]">
                          {r.exchange}
                        </span>
                      ) : (
                        <span className="text-[#9AA1A9] dark:text-[#636C7A]">—</span>
                      )}
                    </td>
                    <td className="px-3 py-2.5 text-right tabular-nums text-[#14171A] dark:text-[#ECEFF4]">
                      {r.item.shares !== null
                        ? formatNum(r.item.shares, r.item.shares % 1 === 0 ? 0 : 2)
                        : '—'}
                    </td>
                    <td className="px-3 py-2.5 text-right tabular-nums text-[#535B63] dark:text-[#9AA4B2]">
                      {formatNativePrice(r.item.avgCost, r.currency)}
                    </td>
                    <td className="px-3 py-2.5 text-right tabular-nums font-medium text-[#14171A] dark:text-[#ECEFF4]">
                      {formatNativePrice(r.livePrice, r.currency)}
                    </td>
                    <td
                      className={`px-3 py-2.5 text-right tabular-nums font-medium ${pctTone(
                        r.changePct
                      )}`}
                    >
                      {formatPct(r.changePct)}
                    </td>
                    <td
                      className={`px-3 py-2.5 text-right tabular-nums font-medium whitespace-nowrap ${pctTone(
                        r.change5yPct
                      )}`}
                    >
                      {formatPct(r.change5yPct)}
                    </td>
                    <td className="px-3 py-2.5 text-right tabular-nums whitespace-nowrap text-[#535B63] dark:text-[#9AA4B2]">
                      {formatMarketCap(r.marketCap, r.currency)}
                    </td>
                    <td className="px-3 py-2.5 text-right tabular-nums font-semibold text-[#14171A] dark:text-[#ECEFF4]">
                      {formatKr(r.marketValueSek)}
                    </td>
                    <td className="px-3 py-2.5 text-right tabular-nums text-[#535B63] dark:text-[#9AA4B2]">
                      {r.weightPct !== null ? `${r.weightPct.toFixed(1)}%` : '—'}
                    </td>
                    <td className={`px-3 py-2.5 text-right tabular-nums ${pctTone(r.pnlSek)}`}>
                      {r.pnlSek !== null ? (
                        <>
                          <div className="font-semibold">{formatKr(r.pnlSek, true)}</div>
                          <div className="text-[10px]">{formatPct(r.pnlPct)}</div>
                        </>
                      ) : (
                        '—'
                      )}
                    </td>
                    <td className="px-3 py-2.5 whitespace-nowrap">
                      {r.nextEarnings ? (
                        <div className="inline-flex items-center gap-1.5">
                          <span className="tabular-nums text-[#1D4ED8] dark:text-[#60A5FA] font-medium">
                            {r.nextEarnings}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              handleAddSingleEarningsEvent(
                                r.item.ticker,
                                r.quote?.name || r.item.name,
                                r.nextEarnings!,
                                'Portfolio'
                              )
                            }
                            className="p-1 rounded hover:bg-[#1D4ED8]/10 dark:hover:bg-[#60A5FA]/15 text-[#1D4ED8] dark:text-[#60A5FA] cursor-pointer"
                            title="Add this earnings date to Events & Macro"
                          >
                            <CalendarPlus className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ) : (
                        <span className="text-[#9AA1A9] dark:text-[#636C7A]">—</span>
                      )}
                    </td>
                    <td className="px-4 py-2.5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1 opacity-70 group-hover:opacity-100">
                        <button
                          type="button"
                          onClick={() => handleEditPosition(r.item)}
                          className="p-1.5 rounded hover:bg-[#EEECE5] dark:hover:bg-[#282E3A] text-[#535B63] dark:text-[#9AA4B2] cursor-pointer"
                          title="Edit position"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeletePosition(r.item.id)}
                          className="p-1.5 rounded hover:bg-[#C23B2B]/10 dark:hover:bg-[#F87171]/15 text-[#535B63] dark:text-[#9AA4B2] hover:text-[#C23B2B] dark:hover:text-[#F87171] cursor-pointer"
                          title="Remove position"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
          </div>
        )}
      </div>

      {/* WATCHLIST SECTION */}
      <div className="bg-white dark:bg-[#161920] border border-[#E4E1D8] dark:border-[#282D38] rounded-lg overflow-hidden">
        <div
          className={`px-4 py-3 ${
            watchlistCollapsed ? '' : 'border-b border-[#E4E1D8] dark:border-[#282D38]'
          } bg-[#FAF9F6] dark:bg-[#1A1E26] flex flex-wrap items-center justify-between gap-2`}
        >
          <div className="flex items-center gap-2">
            <Eye className="w-4 h-4 text-[#1D4ED8] dark:text-[#60A5FA]" />
            <h2 className="text-sm font-semibold text-[#14171A] dark:text-[#ECEFF4]">
              Watchlist ({watchlist.length})
            </h2>
          </div>
          <div className="flex items-center gap-3">
            {!watchlistCollapsed && (
              <span className="hidden sm:inline text-[11px] text-[#7C848D] dark:text-[#727C8A]">
                Track entry targets &amp; upcoming earnings before buying
              </span>
            )}
            <button
              type="button"
              onClick={toggleWatchlistCollapsed}
              aria-expanded={!watchlistCollapsed}
              aria-controls="watchlist-panel-content"
              aria-label={watchlistCollapsed ? 'Expand watchlist panel' : 'Collapse watchlist panel'}
              className="inline-flex items-center justify-center w-7 h-7 rounded-md border border-[#E4E1D8] dark:border-[#2C3240] bg-white dark:bg-[#1D212A] hover:bg-[#F7F6F2] dark:hover:bg-[#252A36] text-[#535B63] dark:text-[#9AA4B2] hover:text-[#14171A] dark:hover:text-[#ECEFF4] transition-colors cursor-pointer shrink-0"
              title={watchlistCollapsed ? 'Expand watchlist panel' : 'Collapse watchlist panel'}
            >
              <ChevronDown
                className={`w-4 h-4 transition-transform duration-150 ${
                  watchlistCollapsed ? '' : 'rotate-180'
                }`}
              />
            </button>
          </div>
        </div>

        {!watchlistCollapsed && (
          <div id="watchlist-panel-content">
        {/* Add / Edit Watchlist Form */}
        <form
          onSubmit={handleSaveWatchlist}
          className="p-3.5 border-b border-[#EEECE5] dark:border-[#232833] bg-[#FDFCFA] dark:bg-[#181C24]"
        >
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-12 gap-2">
            <div className="lg:col-span-2">
              <input
                type="text"
                required
                placeholder="Ticker (e.g. EVO.ST)"
                value={wlTicker}
                onChange={(e) => {
                  const v = e.target.value.toUpperCase();
                  setWlTicker(v);
                  if (v.endsWith('.ST')) setWlCurrency('SEK');
                }}
                className={`${inputCls} font-medium uppercase`}
              />
            </div>
            <div className="lg:col-span-2">
              <input
                type="text"
                placeholder="Name (optional)"
                value={wlName}
                onChange={(e) => setWlName(e.target.value)}
                className={inputCls}
              />
            </div>
            <div className="lg:col-span-2">
              <input
                type="number"
                step="any"
                placeholder="Target Price"
                value={wlTarget}
                onChange={(e) => setWlTarget(e.target.value)}
                className={inputCls}
              />
            </div>
            <div className="lg:col-span-1">
              <select
                value={wlCurrency}
                onChange={(e) => setWlCurrency(e.target.value)}
                className={inputCls}
              >
                <option value="SEK">SEK</option>
                <option value="USD">USD</option>
                <option value="EUR">EUR</option>
              </select>
            </div>
            <div className="lg:col-span-2">
              <input
                type="date"
                title="Optional manual next earnings date"
                value={wlEarnings}
                onChange={(e) => setWlEarnings(e.target.value)}
                className={inputCls}
              />
            </div>
            <div className="col-span-2 sm:col-span-4 lg:col-span-3 flex items-center gap-1.5">
              <button
                type="submit"
                className="flex-1 inline-flex items-center justify-center gap-1 bg-[#14171A] hover:bg-[#272D33] dark:bg-[#ECEFF4] dark:hover:bg-white text-white dark:text-[#0F1115] text-xs font-medium py-1.5 px-3 rounded-md cursor-pointer"
              >
                {editingWatchId ? <Check className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
                {editingWatchId ? 'Update' : 'Add to Watchlist'}
              </button>
              {editingWatchId && (
                <button
                  type="button"
                  onClick={resetWlForm}
                  className="p-1.5 rounded-md border border-[#E4E1D8] dark:border-[#2C3240] text-[#535B63] dark:text-[#9AA4B2] cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
            <div className="col-span-2 sm:col-span-4 lg:col-span-12">
              <input
                type="text"
                placeholder="What are you waiting for? (valuation, catalyst, technical level)…"
                value={wlNotes}
                onChange={(e) => setWlNotes(e.target.value)}
                className={inputCls}
              />
            </div>
          </div>
        </form>

        {/* Watchlist Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-xs border-collapse">
            <thead>
              <tr className="bg-[#F7F6F2] dark:bg-[#1D212A] border-b border-[#E4E1D8] dark:border-[#282D38] text-[11px] uppercase tracking-wider">
                <SortButton active={wlSortKey === 'ticker'} dir={wlSortDir} label="Stock" align="left" onClick={() => handleWlSort('ticker')} className="pl-1" />
                <SortButton active={wlSortKey === 'exchange'} dir={wlSortDir} label="Exchange" align="left" onClick={() => handleWlSort('exchange')} />
                <SortButton active={wlSortKey === 'livePrice'} dir={wlSortDir} label="Live Price" onClick={() => handleWlSort('livePrice')} />
                <SortButton active={wlSortKey === 'changePct'} dir={wlSortDir} label="1D %" onClick={() => handleWlSort('changePct')} />
                <SortButton active={wlSortKey === 'change5yPct'} dir={wlSortDir} label="5Y %" onClick={() => handleWlSort('change5yPct')} />
                <SortButton active={wlSortKey === 'marketCap'} dir={wlSortDir} label="Market Cap" onClick={() => handleWlSort('marketCap')} />
                <SortButton active={wlSortKey === 'targetPrice'} dir={wlSortDir} label="Target Price" onClick={() => handleWlSort('targetPrice')} />
                <SortButton active={wlSortKey === 'distPct'} dir={wlSortDir} label="vs Target" onClick={() => handleWlSort('distPct')} />
                <SortButton active={wlSortKey === 'nextEarnings'} dir={wlSortDir} label="Next Earnings" align="left" onClick={() => handleWlSort('nextEarnings')} />
                <SortButton active={wlSortKey === 'notes'} dir={wlSortDir} label="Notes" align="left" onClick={() => handleWlSort('notes')} />
                <th className="text-right font-semibold px-4 py-2.5 text-[#535B63] dark:text-[#9AA4B2]">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EEECE5] dark:divide-[#232833]">
              {watchlistRows.length === 0 ? (
                <tr>
                  <td
                    colSpan={11}
                    className="px-6 py-8 text-center text-xs text-[#7C848D] dark:text-[#727C8A]"
                  >
                    Your watchlist is empty. Add stocks you are tracking above.
                  </td>
                </tr>
              ) : (
                watchlistRows.map((row) => {
                  const w = row.item;
                  const q = row.quote;
                  const cur = row.currency;
                  const livePrice = row.livePrice;
                  const distPct = row.distPct;
                  const atOrBelowTarget = distPct !== null && distPct <= 0;
                  const nextEarnings = row.nextEarnings;

                  return (
                    <tr
                      key={w.id}
                      onClick={(e) => {
                        if ((e.target as HTMLElement).closest('button, a, input')) return;
                        setChartTarget({
                          symbol: w.ticker,
                          name: q?.name || w.name,
                          exchange: row.exchange,
                          category: 'Watchlist',
                          currency: cur,
                          livePrice,
                          changePct: q?.changePct ?? null,
                          marketCap: row.marketCap,
                        });
                      }}
                      title="Click to open interactive 2Y chart"
                      className="hover:bg-[#FAF9F5] dark:hover:bg-[#1E222B] transition-colors group cursor-pointer"
                    >
                      <td className="px-4 py-2.5">
                        <div className="font-semibold text-[#14171A] dark:text-[#ECEFF4]">
                          {w.ticker}
                        </div>
                        <div className="text-[11px] text-[#7C848D] dark:text-[#727C8A] truncate max-w-[180px]">
                          {q?.name || w.name}
                        </div>
                      </td>
                      <td className="px-3 py-2.5 whitespace-nowrap">
                        {row.exchange ? (
                          <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[11px] font-medium bg-[#F1EFE9] dark:bg-[#232834] text-[#535B63] dark:text-[#9AA4B2]">
                            {row.exchange}
                          </span>
                        ) : (
                          <span className="text-[#9AA1A9] dark:text-[#636C7A]">—</span>
                        )}
                      </td>
                      <td className="px-3 py-2.5 text-right tabular-nums font-medium text-[#14171A] dark:text-[#ECEFF4]">
                        {formatNativePrice(livePrice, cur)}
                      </td>
                      <td
                        className={`px-3 py-2.5 text-right tabular-nums font-medium ${pctTone(
                          q?.changePct ?? null
                        )}`}
                      >
                        {formatPct(q?.changePct)}
                      </td>
                      <td
                        className={`px-3 py-2.5 text-right tabular-nums font-medium whitespace-nowrap ${pctTone(
                          row.change5yPct
                        )}`}
                      >
                        {formatPct(row.change5yPct)}
                      </td>
                      <td className="px-3 py-2.5 text-right tabular-nums whitespace-nowrap text-[#535B63] dark:text-[#9AA4B2]">
                        {formatMarketCap(row.marketCap, cur)}
                      </td>
                      <td className="px-3 py-2.5 text-right tabular-nums text-[#535B63] dark:text-[#9AA4B2]">
                        {formatNativePrice(w.targetPrice, cur)}
                      </td>
                      <td className="px-3 py-2.5 text-right tabular-nums">
                        {distPct !== null ? (
                          <span
                            className={`inline-flex items-center px-1.5 py-0.5 rounded text-[11px] font-medium ${
                              atOrBelowTarget
                                ? 'bg-[#0D7A5F]/15 dark:bg-[#34D399]/20 text-[#0D7A5F] dark:text-[#34D399]'
                                : 'text-[#535B63] dark:text-[#9AA4B2]'
                            }`}
                          >
                            {atOrBelowTarget ? 'In Buy Zone ' : ''}
                            {formatPct(distPct)}
                          </span>
                        ) : (
                          <span className="text-[#9AA1A9] dark:text-[#636C7A]">—</span>
                        )}
                      </td>
                      <td className="px-3 py-2.5 whitespace-nowrap">
                        {nextEarnings ? (
                          <div className="inline-flex items-center gap-1.5">
                            <span className="tabular-nums text-[#1D4ED8] dark:text-[#60A5FA] font-medium">
                              {nextEarnings}
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                handleAddSingleEarningsEvent(
                                  w.ticker,
                                  q?.name || w.name,
                                  nextEarnings,
                                  'Watchlist'
                                )
                              }
                              className="p-1 rounded hover:bg-[#1D4ED8]/10 dark:hover:bg-[#60A5FA]/15 text-[#1D4ED8] dark:text-[#60A5FA] cursor-pointer"
                              title="Add this earnings date to Events & Macro"
                            >
                              <CalendarPlus className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ) : (
                          <span className="text-[#9AA1A9] dark:text-[#636C7A]">—</span>
                        )}
                      </td>
                      <td className="px-3 py-2.5 text-[#535B63] dark:text-[#9AA4B2] max-w-[240px] truncate">
                        {w.notes || '—'}
                      </td>
                      <td className="px-4 py-2.5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1 opacity-70 group-hover:opacity-100">
                          <button
                            type="button"
                            onClick={() => handlePromoteToPortfolio(w)}
                            className="p-1.5 rounded hover:bg-[#0D7A5F]/10 dark:hover:bg-[#34D399]/15 text-[#0D7A5F] dark:text-[#34D399] cursor-pointer"
                            title="Copy to Portfolio form"
                          >
                            <ArrowUpRight className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleEditWatchlist(w)}
                            className="p-1.5 rounded hover:bg-[#EEECE5] dark:hover:bg-[#282E3A] text-[#535B63] dark:text-[#9AA4B2] cursor-pointer"
                            title="Edit watchlist item"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteWatchlist(w.id)}
                            className="p-1.5 rounded hover:bg-[#C23B2B]/10 dark:hover:bg-[#F87171]/15 text-[#535B63] dark:text-[#9AA4B2] hover:text-[#C23B2B] dark:hover:text-[#F87171] cursor-pointer"
                            title="Remove from watchlist"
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
        )}
      </div>
      <StockChartDrawer target={chartTarget} onClose={() => setChartTarget(null)} />
    </div>
  );
};
