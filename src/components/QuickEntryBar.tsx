import React, { useEffect, useMemo, useState } from 'react';
import { RefreshCw, Plus, Check, X, Sparkles, ArrowRightLeft, Clock } from 'lucide-react';
import type { ComputedEntry, JournalEntry } from '../types';
import { api } from '../utils/api';
import {
  formatKr,
  formatPct,
  formatSyncTimestamp,
  formatSyncTimestampFull,
  todayISO,
} from '../utils/calculations';

interface QuickEntryBarProps {
  entries: ComputedEntry[];
  editingEntry: JournalEntry | null;
  onCancelEdit: () => void;
  onSaved: (entries: JournalEntry[]) => void;
}

export const QuickEntryBar: React.FC<QuickEntryBarProps> = ({
  entries,
  editingEntry,
  onCancelEdit,
  onSaved,
}) => {
  const [date, setDate] = useState(todayISO());
  const [portfolioValue, setPortfolioValue] = useState('');
  const [cashFlowKr, setCashFlowKr] = useState('');
  const [showCashFlow, setShowCashFlow] = useState(false);
  const [omx30, setOmx30] = useState('');
  const [usdSek, setUsdSek] = useState('');
  const [nasdaq, setNasdaq] = useState('');
  const [gold, setGold] = useState('');
  const [comments, setComments] = useState('');

  const [fetching, setFetching] = useState(false);
  const [fetchedAt, setFetchedAt] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ type: 'ok' | 'err' | 'info'; text: string } | null>(null);

  useEffect(() => {
    if (editingEntry) return;
    let cancelled = false;
    setFetching(true);
    api
      .fetchLatestMarket()
      .then((res) => {
        if (cancelled || !res.ok || !res.data) return;
        const d = res.data;
        if (d.omx30?.value != null) setOmx30(String(d.omx30.value));
        if (d.nasdaq?.value != null) setNasdaq(String(d.nasdaq.value));
        if (d.usdSek?.value != null) setUsdSek(String(d.usdSek.value));
        if (d.gold?.value != null) setGold(String(d.gold.value));
        setFetchedAt(res.fetchedAt || new Date().toISOString());
      })
      .catch(() => {
        // Silent on initial load; user can click Auto-Fetch Market to retry
      })
      .finally(() => {
        if (!cancelled) setFetching(false);
      });
    return () => {
      cancelled = true;
    };
    // Run once on initial mount when not editing
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (editingEntry) {
      setDate(editingEntry.date);
      setPortfolioValue(editingEntry.portfolioValue !== null ? String(editingEntry.portfolioValue) : '');
      setCashFlowKr(editingEntry.cashFlowKr ? String(editingEntry.cashFlowKr) : '');
      setShowCashFlow(Boolean(editingEntry.cashFlowKr));
      setOmx30(editingEntry.omx30 !== null ? String(editingEntry.omx30) : '');
      setUsdSek(editingEntry.usdSek !== null ? String(editingEntry.usdSek) : '');
      setNasdaq(editingEntry.nasdaq !== null ? String(editingEntry.nasdaq) : '');
      setGold(editingEntry.gold !== null ? String(editingEntry.gold) : '');
      setComments(editingEntry.comments || '');
      setStatusMsg(null);
    }
  }, [editingEntry]);

  const previousEntry = useMemo(() => {
    for (let i = entries.length - 1; i >= 0; i--) {
      if (entries[i].date < date) return entries[i];
    }
    return null;
  }, [entries, date]);

  const livePreview = useMemo(() => {
    const pv = Number(portfolioValue);
    const cf = Number(cashFlowKr) || 0;
    if (!portfolioValue || !Number.isFinite(pv) || !previousEntry?.portfolioValue) return null;
    const gainKr = pv - previousEntry.portfolioValue - cf;
    const denom = previousEntry.portfolioValue + cf;
    const pct = denom > 0 ? (gainKr / denom) * 100 : null;
    return { gainKr, pct };
  }, [portfolioValue, cashFlowKr, previousEntry]);

  const handleAutoFetch = async () => {
    setFetching(true);
    setStatusMsg(null);
    try {
      const isToday = date >= todayISO();
      const res = isToday ? await api.fetchLatestMarket() : await api.fetchMarketForDate(date);

      if (!res.ok || !res.data) {
        setStatusMsg({
          type: 'err',
          text: res.error || 'Could not fetch live quotes. You can still enter values manually.',
        });
        return;
      }

      const d = res.data;
      if (d.omx30?.value != null) setOmx30(String(d.omx30.value));
      if (d.nasdaq?.value != null) setNasdaq(String(d.nasdaq.value));
      if (d.usdSek?.value != null) setUsdSek(String(d.usdSek.value));
      if (d.gold?.value != null) setGold(String(d.gold.value));
      setFetchedAt(res.fetchedAt || new Date().toISOString());

      const errKeys = Object.keys(res.errors || {});
      if (errKeys.length > 0) {
        setStatusMsg({
          type: 'info',
          text: `Fetched available quotes (missing: ${errKeys.join(', ')}).`,
        });
      } else {
        setStatusMsg({
          type: 'ok',
          text: isToday
            ? 'Synced latest OMXS30, Nasdaq, USD/SEK & Gold from Yahoo Finance.'
            : `Synced historical closes for ${date}.`,
        });
      }
    } catch (err) {
      setStatusMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'Market fetch failed.',
      });
    } finally {
      setFetching(false);
    }
  };

  const resetForm = () => {
    setDate(todayISO());
    setPortfolioValue('');
    setCashFlowKr('');
    setShowCashFlow(false);
    setOmx30('');
    setUsdSek('');
    setNasdaq('');
    setGold('');
    setComments('');
    onCancelEdit();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!date) return;
    setSaving(true);
    setStatusMsg(null);
    try {
      const payload = {
        id: editingEntry?.id,
        date,
        portfolioValue: portfolioValue === '' ? null : Number(portfolioValue),
        cashFlowKr: cashFlowKr === '' ? 0 : Number(cashFlowKr),
        omx30: omx30 === '' ? null : Number(omx30),
        usdSek: usdSek === '' ? null : Number(usdSek),
        nasdaq: nasdaq === '' ? null : Number(nasdaq),
        gold: gold === '' ? null : Number(gold),
        comments,
      };
      const res = editingEntry
        ? await api.updateEntry(editingEntry.id, payload)
        : await api.saveEntry(payload);
      onSaved(res.entries);
      setStatusMsg({
        type: 'ok',
        text: editingEntry ? `Updated entry for ${date}.` : `Logged entry for ${date}.`,
      });
      if (editingEntry) {
        resetForm();
      } else {
        setComments('');
      }
    } catch (err) {
      setStatusMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'Failed to save entry.',
      });
    } finally {
      setSaving(false);
    }
  };

  const inputCls =
    'w-full bg-[#F7F6F2] dark:bg-[#1D212A] border border-[#E4E1D8] dark:border-[#2C3240] rounded-md px-2.5 py-1.5 text-sm text-[#14171A] dark:text-[#ECEFF4] placeholder:text-[#9AA1A9] dark:placeholder:text-[#636C7A] focus:outline-none focus:bg-white dark:focus:bg-[#161920] focus:border-[#0D7A5F] dark:focus:border-[#34D399] focus:ring-2 focus:ring-[#0D7A5F]/15 dark:focus:ring-[#34D399]/15 transition-colors tabular-nums';

  return (
    <form
      onSubmit={handleSubmit}
      className={`bg-white dark:bg-[#161920] border rounded-lg p-4 transition-colors ${
        editingEntry
          ? 'border-[#0D7A5F] dark:border-[#34D399] ring-1 ring-[#0D7A5F]/20 dark:ring-[#34D399]/20'
          : 'border-[#E4E1D8] dark:border-[#282D38]'
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <div className="flex items-center gap-2.5">
          <h2 className="text-sm font-semibold text-[#14171A] dark:text-[#ECEFF4]">
            {editingEntry ? `Editing ${editingEntry.date}` : 'Log Daily Entry'}
          </h2>
          {livePreview && (
            <span
              className={`text-xs font-medium px-2 py-0.5 rounded-full tabular-nums ${
                livePreview.gainKr >= 0
                  ? 'bg-[#0D7A5F]/10 dark:bg-[#34D399]/15 text-[#0D7A5F] dark:text-[#34D399]'
                  : 'bg-[#C23B2B]/10 dark:bg-[#F87171]/15 text-[#C23B2B] dark:text-[#F87171]'
              }`}
            >
              1D Preview: {formatKr(livePreview.gainKr, true)} ({formatPct(livePreview.pct)})
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {fetchedAt && (
            <span
              className="inline-flex items-center gap-1 text-[11px] text-[#7C848D] dark:text-[#727C8A] tabular-nums mr-1"
              title={`Last synced: ${formatSyncTimestampFull(fetchedAt)}`}
            >
              <Clock className="w-3 h-3 shrink-0" />
              Last synced {formatSyncTimestamp(fetchedAt)}
            </span>
          )}
          <button
            type="button"
            onClick={() => setShowCashFlow((v) => !v)}
            className={`inline-flex items-center gap-1.5 text-xs font-medium px-2.5 py-1.5 rounded-md border transition-colors cursor-pointer ${
              showCashFlow
                ? 'bg-[#14171A] text-white border-[#14171A] dark:bg-[#ECEFF4] dark:text-[#0F1115] dark:border-[#ECEFF4]'
                : 'bg-white dark:bg-[#1D212A] text-[#535B63] dark:text-[#9AA4B2] border-[#E4E1D8] dark:border-[#2C3240] hover:bg-[#F7F6F2] dark:hover:bg-[#252A36]'
            }`}
            title="Track deposits or withdrawals so your 1-day % return stays accurate"
          >
            <ArrowRightLeft className="w-3.5 h-3.5" />
            Deposit / Withdrawal
          </button>

          <button
            type="button"
            onClick={handleAutoFetch}
            disabled={fetching}
            className="inline-flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded-md bg-[#0D7A5F]/10 dark:bg-[#34D399]/15 text-[#0D7A5F] dark:text-[#34D399] hover:bg-[#0D7A5F]/15 dark:hover:bg-[#34D399]/20 border border-[#0D7A5F]/20 dark:border-[#34D399]/30 disabled:opacity-60 transition-colors cursor-pointer"
          >
            {fetching ? (
              <RefreshCw className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Sparkles className="w-3.5 h-3.5" />
            )}
            {fetching ? 'Fetching quotes…' : 'Auto-Fetch Market'}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-7 gap-2.5">
        <div>
          <label className="block text-[11px] font-medium text-[#535B63] dark:text-[#9AA4B2] mb-1">
            Date
          </label>
          <input
            type="date"
            required
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className={inputCls}
          />
        </div>

        <div>
          <label className="block text-[11px] font-medium text-[#535B63] dark:text-[#9AA4B2] mb-1">
            Portfolio (Kr)
          </label>
          <input
            type="number"
            step="any"
            value={portfolioValue}
            onChange={(e) => setPortfolioValue(e.target.value)}
            className={`${inputCls} font-medium`}
          />
        </div>

        <div>
          <label className="block text-[11px] font-medium text-[#535B63] dark:text-[#9AA4B2] mb-1">
            OMXS30
          </label>
          <input
            type="number"
            step="any"
            value={omx30}
            onChange={(e) => setOmx30(e.target.value)}
            className={inputCls}
          />
        </div>

        <div>
          <label className="block text-[11px] font-medium text-[#535B63] dark:text-[#9AA4B2] mb-1">
            Nasdaq
          </label>
          <input
            type="number"
            step="any"
            value={nasdaq}
            onChange={(e) => setNasdaq(e.target.value)}
            className={inputCls}
          />
        </div>

        <div>
          <label className="block text-[11px] font-medium text-[#535B63] dark:text-[#9AA4B2] mb-1">
            USD/SEK
          </label>
          <input
            type="number"
            step="any"
            value={usdSek}
            onChange={(e) => setUsdSek(e.target.value)}
            className={inputCls}
          />
        </div>

        <div>
          <label className="block text-[11px] font-medium text-[#535B63] dark:text-[#9AA4B2] mb-1">
            Gold ($)
          </label>
          <input
            type="number"
            step="any"
            value={gold}
            onChange={(e) => setGold(e.target.value)}
            className={inputCls}
          />
        </div>

        {showCashFlow && (
          <div>
            <label className="block text-[11px] font-medium text-[#535B63] dark:text-[#9AA4B2] mb-1">
              Cash Flow (Kr)
            </label>
            <input
              type="number"
              step="any"
              placeholder="+10000 / -5000"
              value={cashFlowKr}
              onChange={(e) => setCashFlowKr(e.target.value)}
              className={inputCls}
            />
          </div>
        )}

        <div
          className={
            showCashFlow
              ? 'col-span-2 sm:col-span-3 lg:col-span-7'
              : 'col-span-2 sm:col-span-3 lg:col-span-1 flex items-end'
          }
        >
          {!showCashFlow ? (
            <button
              type="submit"
              disabled={saving}
              className="w-full inline-flex items-center justify-center gap-1.5 bg-[#14171A] hover:bg-[#272D33] dark:bg-[#ECEFF4] dark:hover:bg-white text-white dark:text-[#0F1115] text-sm font-medium py-1.5 px-3 rounded-md transition-colors disabled:opacity-60 cursor-pointer"
            >
              {editingEntry ? <Check className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
              {saving ? 'Saving…' : editingEntry ? 'Update' : 'Save'}
            </button>
          ) : null}
        </div>
      </div>

      <div className="mt-2.5 flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
        <input
          type="text"
          placeholder="Comments, trade notes, market drivers, psychology…"
          value={comments}
          onChange={(e) => setComments(e.target.value)}
          className={`${inputCls} flex-1`}
        />

        {(showCashFlow || editingEntry) && (
          <div className="flex items-center gap-2">
            {showCashFlow && (
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center justify-center gap-1.5 bg-[#14171A] hover:bg-[#272D33] dark:bg-[#ECEFF4] dark:hover:bg-white text-white dark:text-[#0F1115] text-sm font-medium py-1.5 px-4 rounded-md transition-colors disabled:opacity-60 cursor-pointer"
              >
                {editingEntry ? <Check className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
                {saving ? 'Saving…' : editingEntry ? 'Update' : 'Save Entry'}
              </button>
            )}
            {editingEntry && (
              <button
                type="button"
                onClick={resetForm}
                className="inline-flex items-center gap-1 text-xs font-medium px-3 py-1.5 rounded-md border border-[#E4E1D8] dark:border-[#2C3240] text-[#535B63] dark:text-[#9AA4B2] hover:bg-[#F7F6F2] dark:hover:bg-[#1D212A] cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
                Cancel
              </button>
            )}
          </div>
        )}
      </div>

      {statusMsg && (
        <div
          className={`mt-2.5 text-xs px-3 py-1.5 rounded-md flex items-center justify-between ${
            statusMsg.type === 'ok'
              ? 'bg-[#0D7A5F]/10 dark:bg-[#34D399]/15 text-[#0D7A5F] dark:text-[#34D399]'
              : statusMsg.type === 'err'
              ? 'bg-[#C23B2B]/10 dark:bg-[#F87171]/15 text-[#C23B2B] dark:text-[#F87171]'
              : 'bg-[#A86B0A]/10 dark:bg-[#F59E0B]/15 text-[#A86B0A] dark:text-[#F59E0B]'
          }`}
        >
          <span>{statusMsg.text}</span>
          <button
            type="button"
            onClick={() => setStatusMsg(null)}
            className="opacity-70 hover:opacity-100 ml-2 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </form>
  );
};
