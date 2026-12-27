import React, { useEffect, useMemo, useState } from 'react';
import {
  Table2,
  LineChart as LineChartIcon,
  CalendarDays,
  Briefcase,
  FileSpreadsheet,
  Trash2,
  TrendingUp,
  Sun,
  Moon,
} from 'lucide-react';
import type { JournalEntry, MarketEvent, PortfolioItem, WatchlistItem } from './types';
import { api } from './utils/api';
import { computeEntries, todayISO } from './utils/calculations';
import { SummaryStrip } from './components/SummaryStrip';
import { QuickEntryBar } from './components/QuickEntryBar';
import { JournalTable } from './components/JournalTable';
import { AnalyticsView } from './components/AnalyticsView';
import { EventsView } from './components/EventsView';
import { PortfolioView } from './components/PortfolioView';
import { ImportExportModal } from './components/ImportExportModal';

type Tab = 'ledger' | 'analytics' | 'portfolio' | 'events';

function getInitialTab(): Tab {
  if (typeof window === 'undefined') return 'ledger';
  const hash = window.location.hash.replace('#', '');
  if (hash === 'analytics' || hash === 'events' || hash === 'portfolio' || hash === 'ledger') {
    return hash;
  }
  return 'ledger';
}

export default function App() {
  const [tab, setTabState] = useState<Tab>(getInitialTab);

  const setTab = (next: Tab) => {
    setTabState(next);
    if (typeof window !== 'undefined') {
      window.history.replaceState(null, '', `#${next}`);
    }
  };
  const [entries, setEntries] = useState<JournalEntry[]>([]);
  const [events, setEvents] = useState<MarketEvent[]>([]);
  const [portfolio, setPortfolio] = useState<PortfolioItem[]>([]);
  const [watchlist, setWatchlist] = useState<WatchlistItem[]>([]);
  const [lastEarningsSyncedAt, setLastEarningsSyncedAtState] = useState<string | null>(() => {
    try {
      return localStorage.getItem('stock-journal-earnings-synced-at');
    } catch {
      return null;
    }
  });
  const [isSampleData, setIsSampleData] = useState(false);

  const setLastEarningsSyncedAt = (ts: string | null) => {
    setLastEarningsSyncedAtState(ts);
    try {
      if (ts) localStorage.setItem('stock-journal-earnings-synced-at', ts);
      else localStorage.removeItem('stock-journal-earnings-synced-at');
    } catch {
      // ignore storage errors
    }
  };
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [editingEntry, setEditingEntry] = useState<JournalEntry | null>(null);
  const [focusLedgerDate, setFocusLedgerDate] = useState<string | null>(null);
  const [importExportOpen, setImportExportOpen] = useState(false);
  const [darkMode, setDarkMode] = useState<boolean>(() =>
    typeof document !== 'undefined' && document.documentElement.classList.contains('dark')
  );

  const toggleDarkMode = () => {
    setDarkMode((prev) => {
      const next = !prev;
      document.documentElement.classList.toggle('dark', next);
      try {
        localStorage.setItem('stock-journal-theme', next ? 'dark' : 'light');
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  useEffect(() => {
    api
      .getData()
      .then((store) => {
        setEntries(store.entries || []);
        setEvents(store.events || []);
        setPortfolio(store.portfolio || []);
        setWatchlist(store.watchlist || []);
        if (store.lastEarningsSyncedAt) {
          setLastEarningsSyncedAt(store.lastEarningsSyncedAt);
        }
        setIsSampleData(Boolean(store.isSampleData));
      })
      .catch((err) => {
        setError(err instanceof Error ? err.message : 'Failed to load journal data.');
      })
      .finally(() => setLoading(false));
  }, []);

  const computedEntries = useMemo(() => computeEntries(entries), [entries]);

  const nextUpcomingEvent = useMemo(() => {
    const today = todayISO();
    return events
      .filter((e) => e.date >= today)
      .sort((a, b) => a.date.localeCompare(b.date))[0] ?? null;
  }, [events]);

  const handleDeleteEntry = async (id: string) => {
    if (!window.confirm('Delete this journal entry?')) return;
    const res = await api.deleteEntry(id);
    setEntries(res.entries);
    setIsSampleData(false);
    if (editingEntry?.id === id) setEditingEntry(null);
  };

  const handleClearSample = async () => {
    if (!window.confirm('Clear all sample entries so you can start fresh?')) return;
    const res = await api.clearEntries();
    setEntries(res.entries);
    setIsSampleData(false);
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F7F6F2] dark:bg-[#0F1115] text-[#14171A] dark:text-[#ECEFF4]">
      {/* Top Navigation */}
      <header className="sticky top-0 z-30 bg-white/95 dark:bg-[#161920]/95 backdrop-blur-sm border-b border-[#E4E1D8] dark:border-[#282D38]">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
          <div className="flex items-center gap-6">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-md bg-[#14171A] dark:bg-[#232833] text-white flex items-center justify-center border border-transparent dark:border-[#323846]">
                <TrendingUp className="w-4 h-4 text-[#4ADE80]" />
              </div>
              <span className="font-semibold text-sm tracking-tight text-[#14171A] dark:text-[#ECEFF4] whitespace-nowrap">
                Stock Journal
              </span>
            </div>

            <nav className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setTab('ledger')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                  tab === 'ledger'
                    ? 'bg-[#14171A] text-white dark:bg-[#ECEFF4] dark:text-[#0F1115]'
                    : 'text-[#535B63] dark:text-[#9AA4B2] hover:bg-[#F1EFE9] dark:hover:bg-[#1D212A] hover:text-[#14171A] dark:hover:text-[#ECEFF4]'
                }`}
              >
                <Table2 className="w-3.5 h-3.5 shrink-0" />
                Journal Ledger
              </button>
              <button
                type="button"
                onClick={() => setTab('analytics')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                  tab === 'analytics'
                    ? 'bg-[#14171A] text-white dark:bg-[#ECEFF4] dark:text-[#0F1115]'
                    : 'text-[#535B63] dark:text-[#9AA4B2] hover:bg-[#F1EFE9] dark:hover:bg-[#1D212A] hover:text-[#14171A] dark:hover:text-[#ECEFF4]'
                }`}
              >
                <LineChartIcon className="w-3.5 h-3.5 shrink-0" />
                Analytics
              </button>
              <button
                type="button"
                onClick={() => setTab('portfolio')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                  tab === 'portfolio'
                    ? 'bg-[#14171A] text-white dark:bg-[#ECEFF4] dark:text-[#0F1115]'
                    : 'text-[#535B63] dark:text-[#9AA4B2] hover:bg-[#F1EFE9] dark:hover:bg-[#1D212A] hover:text-[#14171A] dark:hover:text-[#ECEFF4]'
                }`}
              >
                <Briefcase className="w-3.5 h-3.5 shrink-0" />
                Portfolio &amp; Watchlist
              </button>
              <button
                type="button"
                onClick={() => setTab('events')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                  tab === 'events'
                    ? 'bg-[#14171A] text-white dark:bg-[#ECEFF4] dark:text-[#0F1115]'
                    : 'text-[#535B63] dark:text-[#9AA4B2] hover:bg-[#F1EFE9] dark:hover:bg-[#1D212A] hover:text-[#14171A] dark:hover:text-[#ECEFF4]'
                }`}
              >
                <CalendarDays className="w-3.5 h-3.5 shrink-0" />
                Events &amp; Macro
                <span className="ml-0.5 text-[10px] px-1.5 py-0.2 rounded-full bg-black/10 dark:bg-white/15 tabular-nums">
                  {events.length}
                </span>
              </button>
            </nav>
          </div>

          <div className="flex items-center gap-2.5">
            {nextUpcomingEvent && (
              <button
                type="button"
                onClick={() => setTab('events')}
                className="hidden xl:inline-flex items-center gap-2 text-xs px-2.5 py-1 rounded-md bg-[#FAF9F6] dark:bg-[#1D212A] border border-[#E4E1D8] dark:border-[#282D38] text-[#535B63] dark:text-[#9AA4B2] hover:border-[#C7C2B6] dark:hover:border-[#3A4152] cursor-pointer"
                title="View upcoming market events"
              >
                <span className="w-1.5 h-1.5 rounded-full bg-[#C23B2B] dark:bg-[#F87171]" />
                <span className="font-medium text-[#14171A] dark:text-[#ECEFF4]">
                  {nextUpcomingEvent.title}
                </span>
                <span className="text-[#7C848D] dark:text-[#727C8A] tabular-nums">
                  {nextUpcomingEvent.date}
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setImportExportOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap border border-[#E4E1D8] dark:border-[#282D38] bg-white dark:bg-[#1D212A] hover:bg-[#F7F6F2] dark:hover:bg-[#252A36] text-[#14171A] dark:text-[#ECEFF4] transition-colors cursor-pointer"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-[#0D7A5F] dark:text-[#34D399]" />
              Excel Import / Export
            </button>

            <button
              type="button"
              onClick={toggleDarkMode}
              className="inline-flex items-center justify-center w-8 h-8 rounded-md border border-[#E4E1D8] dark:border-[#282D38] bg-white dark:bg-[#1D212A] hover:bg-[#F7F6F2] dark:hover:bg-[#252A36] text-[#535B63] dark:text-[#ECEFF4] transition-colors cursor-pointer"
              title={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
              aria-label={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
            >
              {darkMode ? <Sun className="w-4 h-4 text-[#F59E0B]" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-[1440px] w-full mx-auto px-4 sm:px-6 py-5 space-y-4">
        {isSampleData && (
          <div className="bg-[#FAF8F2] dark:bg-[#1A1D24] border border-[#E4DEC9] dark:border-[#2E3442] rounded-lg px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="text-[#535B63] dark:text-[#9AA4B2]">
              Showing <strong className="text-[#14171A] dark:text-[#ECEFF4]">sample journal data</strong> so you can explore the charts and calculations right away.
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setImportExportOpen(true)}
                className="font-medium text-[#0D7A5F] dark:text-[#34D399] hover:underline cursor-pointer"
              >
                Import your Excel file
              </button>
              <span className="text-[#D0CBC0] dark:text-[#3A4152]">·</span>
              <button
                type="button"
                onClick={handleClearSample}
                className="inline-flex items-center gap-1 font-medium text-[#C23B2B] dark:text-[#F87171] hover:underline cursor-pointer"
              >
                <Trash2 className="w-3 h-3" />
                Clear sample data
              </button>
            </div>
          </div>
        )}

        {error && (
          <div className="bg-[#C23B2B]/10 dark:bg-[#F87171]/15 border border-[#C23B2B]/20 dark:border-[#F87171]/30 text-[#C23B2B] dark:text-[#F87171] rounded-lg px-4 py-3 text-xs">
            {error} — Make sure the backend server is running (<code className="font-mono">npm run dev</code>).
          </div>
        )}

        {loading ? (
          <div className="space-y-4">
            <div className="h-20 bg-white dark:bg-[#161920] border border-[#E4E1D8] dark:border-[#282D38] rounded-lg animate-pulse" />
            <div className="h-32 bg-white dark:bg-[#161920] border border-[#E4E1D8] dark:border-[#282D38] rounded-lg animate-pulse" />
            <div className="h-96 bg-white dark:bg-[#161920] border border-[#E4E1D8] dark:border-[#282D38] rounded-lg animate-pulse" />
          </div>
        ) : (
          <>
            <SummaryStrip entries={computedEntries} />

            {tab === 'ledger' && (
              <>
                <QuickEntryBar
                  entries={computedEntries}
                  editingEntry={editingEntry}
                  onCancelEdit={() => setEditingEntry(null)}
                  onSaved={(updated) => {
                    setEntries(updated);
                    setIsSampleData(false);
                  }}
                />
                <JournalTable
                  entries={computedEntries}
                  events={events}
                  focusDate={focusLedgerDate}
                  onFocusDateHandled={() => setFocusLedgerDate(null)}
                  onEdit={(entry) => {
                    setEditingEntry(entry);
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  onDelete={handleDeleteEntry}
                />
              </>
            )}

            {tab === 'analytics' && (
              <AnalyticsView
                entries={computedEntries}
                events={events}
                darkMode={darkMode}
                onSelectDate={(date) => {
                  setFocusLedgerDate(date);
                  setTab('ledger');
                }}
              />
            )}

            {tab === 'portfolio' && (
              <PortfolioView
                portfolio={portfolio}
                watchlist={watchlist}
                onPortfolioChange={setPortfolio}
                onWatchlistChange={setWatchlist}
                onEventsChange={setEvents}
                lastEarningsSyncedAt={lastEarningsSyncedAt}
                onEarningsSynced={setLastEarningsSyncedAt}
              />
            )}

            {tab === 'events' && (
              <EventsView
                events={events}
                entries={computedEntries}
                onEventsChange={(updated) => setEvents(updated)}
                lastEarningsSyncedAt={lastEarningsSyncedAt}
                onEarningsSynced={setLastEarningsSyncedAt}
              />
            )}
          </>
        )}
      </main>

      <ImportExportModal
        open={importExportOpen}
        onClose={() => setImportExportOpen(false)}
        entries={computedEntries}
        events={events}
        onImported={(updated) => {
          setEntries(updated);
          setIsSampleData(false);
        }}
      />
    </div>
  );
}
