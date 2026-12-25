import React, { useMemo, useState } from 'react';
import { CalendarPlus, Trash2, Sparkles, Clock, X } from 'lucide-react';
import type { ComputedEntry, EventImpact, EventType, MarketEvent } from '../types';
import { api } from '../utils/api';
import {
  formatKr,
  formatPct,
  formatSyncTimestamp,
  formatSyncTimestampFull,
  todayISO,
} from '../utils/calculations';

interface EventsViewProps {
  events: MarketEvent[];
  entries: ComputedEntry[];
  onEventsChange: (events: MarketEvent[]) => void;
  lastEarningsSyncedAt?: string | null;
  onEarningsSynced?: (timestamp: string) => void;
}

const EVENT_TYPES: EventType[] = ['FED', 'EARNINGS', 'MACRO', 'HOLIDAY', 'DIVIDEND', 'OTHER'];

function badgeClass(type: EventType) {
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

function pctTone(val: number | null) {
  if (val === null) return 'text-[#7C848D] dark:text-[#636C7A]';
  if (val > 0) return 'text-[#0D7A5F] dark:text-[#34D399]';
  if (val < 0) return 'text-[#C23B2B] dark:text-[#F87171]';
  return 'text-[#535B63] dark:text-[#9AA4B2]';
}

export const EventsView: React.FC<EventsViewProps> = ({
  events,
  entries,
  onEventsChange,
  lastEarningsSyncedAt,
  onEarningsSynced,
}) => {
  const [date, setDate] = useState(todayISO());
  const [type, setType] = useState<EventType>('FED');
  const [title, setTitle] = useState('');
  const [impact, setImpact] = useState<EventImpact>('high');
  const [notes, setNotes] = useState('');
  const [filterType, setFilterType] = useState<EventType | 'ALL'>('ALL');
  const [seeding, setSeeding] = useState(false);
  const [seedingHolidays, setSeedingHolidays] = useState(false);
  const [syncingEarnings, setSyncingEarnings] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const entryByDate = useMemo(() => {
    const map = new Map<string, ComputedEntry>();
    for (const e of entries) map.set(e.date, e);
    return map;
  }, [entries]);

  const today = todayISO();

  const { upcoming, past } = useMemo(() => {
    const filtered = events.filter((ev) => filterType === 'ALL' || ev.type === filterType);
    return {
      upcoming: filtered
        .filter((ev) => ev.date >= today)
        .sort((a, b) => a.date.localeCompare(b.date)),
      past: filtered
        .filter((ev) => ev.date < today)
        .sort((a, b) => b.date.localeCompare(a.date)),
    };
  }, [events, filterType, today]);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!date || !title.trim()) return;
    const res = await api.createEvent({
      date,
      type,
      title: title.trim(),
      impact,
      notes: notes.trim(),
    });
    onEventsChange(res.events);
    setTitle('');
    setNotes('');
    setFeedback(`Added "${res.event.title}" on ${res.event.date}.`);
  };

  const handleDelete = async (id: string) => {
    const res = await api.deleteEvent(id);
    onEventsChange(res.events);
  };

  const handleSeedMacro = async (e: React.MouseEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setSeeding(true);
    try {
      const res = await api.seedMacroEvents();
      onEventsChange(res.events);
      setFeedback(
        res.added > 0
          ? `Added ${res.added} FOMC & Riksbank dates for 2026–2027.`
          : 'All 2026–2027 FOMC & Riksbank dates are already in your calendar.'
      );
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Failed to add macro dates.');
    } finally {
      setSeeding(false);
    }
  };

  const handleSeedHolidays = async (e: React.MouseEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setSeedingHolidays(true);
    try {
      const res = await api.seedHolidayEvents();
      onEventsChange(res.events);
      setFeedback(
        res.added > 0
          ? `Added ${res.added} US & Swedish market holidays for 2026–2027.`
          : 'All 2026–2027 US & Swedish market holidays are already in your calendar.'
      );
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Failed to add holiday dates.');
    } finally {
      setSeedingHolidays(false);
    }
  };

  const handleSyncEarnings = async (e: React.MouseEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setSyncingEarnings(true);
    try {
      const res = await api.syncEarningsEvents();
      onEventsChange(res.events);
      onEarningsSynced?.(res.syncedAt || new Date().toISOString());
      setFeedback(
        res.added > 0
          ? `Added ${res.added} earnings event${res.added > 1 ? 's' : ''} from your Portfolio & Watchlist.`
          : res.found.length > 0
          ? `All ${res.found.length} Portfolio & Watchlist earnings dates are already in your calendar.`
          : 'No upcoming earnings dates found for your Portfolio & Watchlist yet.'
      );
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Failed to sync earnings dates.');
    } finally {
      setSyncingEarnings(false);
    }
  };

  const daysUntil = (targetDate: string) => {
    const diff = Math.round(
      (new Date(`${targetDate}T00:00:00`).getTime() - new Date(`${today}T00:00:00`).getTime()) /
        86400000
    );
    if (diff === 0) return 'Today';
    if (diff === 1) return 'Tomorrow';
    return `In ${diff}d`;
  };

  const inputCls =
    'bg-[#F7F6F2] dark:bg-[#1D212A] border border-[#E4E1D8] dark:border-[#2C3240] rounded-md px-2.5 py-1.5 text-sm text-[#14171A] dark:text-[#ECEFF4] placeholder:text-[#9AA1A9] dark:placeholder:text-[#636C7A] focus:outline-none focus:bg-white dark:focus:bg-[#161920] focus:border-[#0D7A5F] dark:focus:border-[#34D399]';

  return (
    <div className="space-y-5">
      {/* Add Event Form */}
      <form
        onSubmit={handleAdd}
        className="bg-white dark:bg-[#161920] border border-[#E4E1D8] dark:border-[#282D38] rounded-lg p-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div>
            <h2 className="text-sm font-semibold text-[#14171A] dark:text-[#ECEFF4]">
              Add Market Event
            </h2>
            <p className="text-xs text-[#7C848D] dark:text-[#727C8A]">
              Track FED meetings, earnings releases, Riksbank decisions, CPI prints, and catalysts
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleSeedMacro}
              disabled={seeding}
              className="inline-flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded-md bg-[#0D7A5F]/10 dark:bg-[#34D399]/15 text-[#0D7A5F] dark:text-[#34D399] hover:bg-[#0D7A5F]/15 dark:hover:bg-[#34D399]/20 border border-[#0D7A5F]/20 dark:border-[#34D399]/30 cursor-pointer disabled:opacity-60"
            >
              <Sparkles className="w-3.5 h-3.5" />
              {seeding ? 'Adding dates…' : 'Auto-Add 2026–2027 FOMC & Riksbank'}
            </button>
            <button
              type="button"
              onClick={handleSeedHolidays}
              disabled={seedingHolidays}
              className="inline-flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded-md bg-[#7C3AED]/10 dark:bg-[#A78BFA]/15 text-[#7C3AED] dark:text-[#A78BFA] hover:bg-[#7C3AED]/15 dark:hover:bg-[#A78BFA]/20 border border-[#7C3AED]/20 dark:border-[#A78BFA]/30 cursor-pointer disabled:opacity-60"
            >
              <Sparkles className="w-3.5 h-3.5" />
              {seedingHolidays ? 'Adding holidays…' : 'Auto-Add US & SE Holidays'}
            </button>
            <button
              type="button"
              onClick={handleSyncEarnings}
              disabled={syncingEarnings}
              className="inline-flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded-md bg-[#1D4ED8]/10 dark:bg-[#60A5FA]/15 text-[#1D4ED8] dark:text-[#60A5FA] hover:bg-[#1D4ED8]/15 dark:hover:bg-[#60A5FA]/20 border border-[#1D4ED8]/20 dark:border-[#60A5FA]/30 cursor-pointer disabled:opacity-60"
            >
              <Sparkles className="w-3.5 h-3.5" />
              {syncingEarnings ? 'Syncing Earnings…' : 'Sync Earnings to Events'}
            </button>
            {lastEarningsSyncedAt && (
              <span
                className="inline-flex items-center gap-1 text-[11px] text-[#7C848D] dark:text-[#727C8A] tabular-nums"
                title={`Last synced: ${formatSyncTimestampFull(lastEarningsSyncedAt)}`}
              >
                <Clock className="w-3 h-3 shrink-0" />
                Last synced {formatSyncTimestamp(lastEarningsSyncedAt)}
              </span>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-2.5">
          <div className="lg:col-span-2">
            <label className="block text-[11px] font-medium text-[#535B63] dark:text-[#9AA4B2] mb-1">
              Date
            </label>
            <input
              type="date"
              required
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className={`${inputCls} w-full tabular-nums`}
            />
          </div>

          <div className="lg:col-span-2">
            <label className="block text-[11px] font-medium text-[#535B63] dark:text-[#9AA4B2] mb-1">
              Category
            </label>
            <select
              value={type}
              onChange={(e) => setType(e.target.value as EventType)}
              className={`${inputCls} w-full`}
            >
              {EVENT_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>

          <div className="lg:col-span-4">
            <label className="block text-[11px] font-medium text-[#535B63] dark:text-[#9AA4B2] mb-1">
              Event Title
            </label>
            <input
              type="text"
              required
              placeholder="e.g. NVDA Q4 Earnings, FOMC Rate Decision…"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className={`${inputCls} w-full`}
            />
          </div>

          <div className="lg:col-span-2">
            <label className="block text-[11px] font-medium text-[#535B63] dark:text-[#9AA4B2] mb-1">
              Impact
            </label>
            <select
              value={impact}
              onChange={(e) => setImpact(e.target.value as EventImpact)}
              className={`${inputCls} w-full`}
            >
              <option value="high">High</option>
              <option value="medium">Medium</option>
              <option value="low">Low</option>
            </select>
          </div>

          <div className="lg:col-span-2 flex items-end">
            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-1.5 bg-[#14171A] hover:bg-[#272D33] dark:bg-[#ECEFF4] dark:hover:bg-white text-white dark:text-[#0F1115] text-sm font-medium py-1.5 px-3 rounded-md transition-colors cursor-pointer"
            >
              <CalendarPlus className="w-4 h-4" />
              Add Event
            </button>
          </div>

          <div className="sm:col-span-2 lg:col-span-12">
            <input
              type="text"
              placeholder="Optional notes (consensus expectations, tickers to watch, thesis)…"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className={`${inputCls} w-full`}
            />
          </div>
        </div>

        {feedback && (
          <div className="mt-2.5 text-xs text-[#0D7A5F] dark:text-[#34D399] bg-[#0D7A5F]/10 dark:bg-[#34D399]/15 px-3 py-1.5 rounded-md flex items-center justify-between gap-2">
            <span>{feedback}</span>
            <button
              type="button"
              onClick={() => setFeedback(null)}
              className="opacity-70 hover:opacity-100 cursor-pointer shrink-0"
              aria-label="Dismiss message"
              title="Dismiss"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </form>

      {/* Filter pills */}
      <div className="flex flex-wrap items-center gap-1.5">
        {(['ALL', ...EVENT_TYPES] as const).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setFilterType(t)}
            className={`px-3 py-1 text-xs font-medium rounded-md border transition-colors cursor-pointer ${
              filterType === t
                ? 'bg-[#14171A] text-white border-[#14171A] dark:bg-[#ECEFF4] dark:text-[#0F1115] dark:border-[#ECEFF4]'
                : 'bg-white dark:bg-[#161920] text-[#535B63] dark:text-[#9AA4B2] border-[#E4E1D8] dark:border-[#282D38] hover:bg-[#F7F6F2] dark:hover:bg-[#1D212A]'
            }`}
          >
            {t === 'ALL' ? `All Events (${events.length})` : t}
          </button>
        ))}
      </div>

      {/* Upcoming & Past Columns */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Upcoming */}
        <div className="bg-white dark:bg-[#161920] border border-[#E4E1D8] dark:border-[#282D38] rounded-lg overflow-hidden">
          <div className="px-4 py-3 border-b border-[#E4E1D8] dark:border-[#282D38] bg-[#FAF9F6] dark:bg-[#1A1E26] flex items-center justify-between">
            <h3 className="text-sm font-semibold text-[#14171A] dark:text-[#ECEFF4]">
              Upcoming Catalysts ({upcoming.length})
            </h3>
            <Clock className="w-4 h-4 text-[#7C848D] dark:text-[#727C8A]" />
          </div>
          <div className="divide-y divide-[#EEECE5] dark:divide-[#232833]">
            {upcoming.length === 0 ? (
              <div className="p-6 text-center text-xs text-[#7C848D] dark:text-[#727C8A]">
                No upcoming events scheduled. Add one above or click Auto-Add FOMC &amp; Riksbank.
              </div>
            ) : (
              upcoming.map((ev) => (
                <div
                  key={ev.id}
                  className="px-4 py-3 flex items-start justify-between gap-3 hover:bg-[#FAF9F5] dark:hover:bg-[#1E222B]"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-semibold text-[#14171A] dark:text-[#ECEFF4] tabular-nums">
                        {ev.date}
                      </span>
                      <span
                        className={`text-[10px] font-semibold px-1.5 py-0.5 rounded border ${badgeClass(
                          ev.type
                        )}`}
                      >
                        {ev.type}
                      </span>
                      <span className="text-[11px] font-medium text-[#0D7A5F] dark:text-[#34D399]">
                        {daysUntil(ev.date)}
                      </span>
                    </div>
                    <div className="mt-1 text-sm font-medium text-[#14171A] dark:text-[#ECEFF4]">
                      {ev.title}
                    </div>
                    {ev.notes && (
                      <div className="mt-0.5 text-xs text-[#535B63] dark:text-[#9AA4B2]">
                        {ev.notes}
                      </div>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDelete(ev.id)}
                    className="p-1.5 rounded text-[#7C848D] dark:text-[#727C8A] hover:text-[#C23B2B] dark:hover:text-[#F87171] hover:bg-[#C23B2B]/10 dark:hover:bg-[#F87171]/15 cursor-pointer shrink-0"
                    title="Delete event"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Past with Market Reaction */}
        <div className="bg-white dark:bg-[#161920] border border-[#E4E1D8] dark:border-[#282D38] rounded-lg overflow-hidden">
          <div className="px-4 py-3 border-b border-[#E4E1D8] dark:border-[#282D38] bg-[#FAF9F6] dark:bg-[#1A1E26] flex items-center justify-between">
            <h3 className="text-sm font-semibold text-[#14171A] dark:text-[#ECEFF4]">
              Past Events &amp; Market Reaction ({past.length})
            </h3>
            <span className="text-[11px] text-[#7C848D] dark:text-[#727C8A]">Linked to journal</span>
          </div>
          <div className="divide-y divide-[#EEECE5] dark:divide-[#232833]">
            {past.length === 0 ? (
              <div className="p-6 text-center text-xs text-[#7C848D] dark:text-[#727C8A]">
                No past events recorded.
              </div>
            ) : (
              past.map((ev) => {
                const day = entryByDate.get(ev.date);
                return (
                  <div
                    key={ev.id}
                    className="px-4 py-3 flex items-start justify-between gap-3 hover:bg-[#FAF9F5] dark:hover:bg-[#1E222B]"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-semibold text-[#535B63] dark:text-[#9AA4B2] tabular-nums">
                          {ev.date}
                        </span>
                        <span
                          className={`text-[10px] font-semibold px-1.5 py-0.5 rounded border ${badgeClass(
                            ev.type
                          )}`}
                        >
                          {ev.type}
                        </span>
                      </div>
                      <div className="mt-1 text-sm font-medium text-[#14171A] dark:text-[#ECEFF4]">
                        {ev.title}
                      </div>
                      {ev.notes && (
                        <div className="mt-0.5 text-xs text-[#535B63] dark:text-[#9AA4B2]">
                          {ev.notes}
                        </div>
                      )}
                      {day && (
                        <div className="mt-1.5 inline-flex flex-wrap items-center gap-3 text-[11px] bg-[#F7F6F2] dark:bg-[#1D212A] px-2.5 py-1 rounded border border-[#EEECE5] dark:border-[#282D38] text-[#535B63] dark:text-[#9AA4B2] tabular-nums">
                          <span>
                            Portfolio:{' '}
                            <strong className={pctTone(day.portfolioPct1d)}>
                              {formatPct(day.portfolioPct1d)}
                            </strong>{' '}
                            <span className={pctTone(day.gainKr)}>
                              ({formatKr(day.gainKr, true)})
                            </span>
                          </span>
                          <span>
                            OMX30:{' '}
                            <strong className={pctTone(day.omx30Pct1d)}>
                              {formatPct(day.omx30Pct1d)}
                            </strong>
                          </span>
                          <span>
                            Nasdaq:{' '}
                            <strong className={pctTone(day.nasdaqPct1d)}>
                              {formatPct(day.nasdaqPct1d)}
                            </strong>
                          </span>
                        </div>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDelete(ev.id)}
                      className="p-1.5 rounded text-[#7C848D] dark:text-[#727C8A] hover:text-[#C23B2B] dark:hover:text-[#F87171] hover:bg-[#C23B2B]/10 dark:hover:bg-[#F87171]/15 cursor-pointer shrink-0"
                      title="Delete event"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
