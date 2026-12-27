import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import type { ComputedEntry, HeaderIndicesResponse } from '../types';
import { api } from '../utils/api';
import {
  computeAssetHorizons,
  formatKr,
  formatNum,
  formatPct,
  formatSyncTimestamp,
  formatSyncTimestampFull,
  type HorizonReturns,
} from '../utils/calculations';

interface SummaryStripProps {
  entries: ComputedEntry[];
}

function pctTone(val: number | null) {
  if (val === null) return 'text-[#9AA1A9] dark:text-[#636C7A]';
  if (val > 0) return 'text-[#0D7A5F] dark:text-[#34D399]';
  if (val < 0) return 'text-[#C23B2B] dark:text-[#F87171]';
  return 'text-[#535B63] dark:text-[#9AA4B2]';
}

const HorizonRow: React.FC<{ horizons: HorizonReturns }> = ({ horizons }) => {
  const items: Array<{ label: keyof HorizonReturns; val: number | null }> = [
    { label: '1W', val: horizons['1W'] },
    { label: '1M', val: horizons['1M'] },
    { label: 'YTD', val: horizons.YTD },
    { label: '1Y', val: horizons['1Y'] },
  ];

  return (
    <div className="mt-2 pt-2 border-t border-[#F1EFE9] dark:border-[#232833] grid grid-cols-4 gap-1.5">
      {items.map(({ label, val }) => (
        <div key={label} className="min-w-0">
          <div className="text-[10px] font-medium text-[#7C848D] dark:text-[#727C8A] leading-none">
            {label}
          </div>
          <div
            className={`mt-1 text-[11px] font-semibold tabular-nums leading-none truncate ${pctTone(
              val
            )}`}
            title={
              val === null ? `Not enough history for ${label} yet` : `${label}: ${formatPct(val)}`
            }
          >
            {formatPct(val)}
          </div>
        </div>
      ))}
    </div>
  );
};

export const SummaryStrip: React.FC<SummaryStripProps> = ({ entries }) => {
  const latestByField = useMemo(() => {
    const findLatest = (
      field: 'portfolioValue' | 'omx30' | 'nasdaq' | 'gold' | 'usdSek'
    ): ComputedEntry | null => {
      for (let i = entries.length - 1; i >= 0; i--) {
        if (entries[i][field] !== null) return entries[i];
      }
      return null;
    };
    return {
      portfolio: findLatest('portfolioValue'),
      omx30: findLatest('omx30'),
      nasdaq: findLatest('nasdaq'),
      gold: findLatest('gold'),
      usdSek: findLatest('usdSek'),
    };
  }, [entries]);
  const latestPortfolio = latestByField.portfolio;
  const [liveIndices, setLiveIndices] = useState<HeaderIndicesResponse['data'] | null>(null);
  const [fetchedAt, setFetchedAt] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [fetchError, setFetchError] = useState<string | null>(null);

  const loadIndices = useCallback(async (forceRefresh = false) => {
    setRefreshing(true);
    setFetchError(null);
    try {
      const res = await api.fetchHeaderIndices(forceRefresh);
      if (res.ok && res.data) {
        setLiveIndices(res.data);
        setFetchedAt(res.fetchedAt || new Date().toISOString());
      } else {
        setFetchError(res.error || 'Failed to load live index data');
      }
    } catch (err) {
      setFetchError(err instanceof Error ? err.message : 'Failed to load live index data');
    } finally {
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadIndices(false);
  }, [loadIndices]);

  const journalHorizons = useMemo(
    () => ({
      portfolio: computeAssetHorizons(entries, 'indexedPortfolio'),
      omx30: computeAssetHorizons(entries, 'omx30'),
      nasdaq: computeAssetHorizons(entries, 'nasdaq'),
      gold: computeAssetHorizons(entries, 'gold'),
    }),
    [entries]
  );

  const omx30Value = liveIndices?.omx30?.value ?? latestByField.omx30?.omx30 ?? null;
  const omx30Pct1d = liveIndices?.omx30
    ? liveIndices.omx30.change1DPct
    : latestByField.omx30?.omx30Pct1d ?? null;
  const omx30Horizons = liveIndices?.omx30?.horizons ?? journalHorizons.omx30;

  const nasdaqValue = liveIndices?.nasdaq?.value ?? latestByField.nasdaq?.nasdaq ?? null;
  const nasdaqPct1d = liveIndices?.nasdaq
    ? liveIndices.nasdaq.change1DPct
    : latestByField.nasdaq?.nasdaqPct1d ?? null;
  const nasdaqHorizons = liveIndices?.nasdaq?.horizons ?? journalHorizons.nasdaq;

  const goldValue = liveIndices?.gold?.value ?? latestByField.gold?.gold ?? null;
  const goldPct1d = liveIndices?.gold
    ? liveIndices.gold.change1DPct
    : latestByField.gold?.goldPct1d ?? null;
  const goldHorizons = liveIndices?.gold?.horizons ?? journalHorizons.gold;

  const usdSekValue = liveIndices?.usdSek?.value ?? latestByField.usdSek?.usdSek ?? null;
  const usdSekPct1d = liveIndices?.usdSek
    ? liveIndices.usdSek.change1DPct
    : latestByField.usdSek?.usdSekPct1d ?? null;

  const alphaYtd =
    journalHorizons.portfolio.YTD !== null && omx30Horizons.YTD !== null
      ? journalHorizons.portfolio.YTD - omx30Horizons.YTD
      : null;

  const refreshTooltip = refreshing
    ? 'Refreshing live index data…'
    : fetchError
    ? `Live refresh failed (${fetchError}) — click to retry`
    : fetchedAt
    ? `Refresh live index data · Last synced ${formatSyncTimestampFull(fetchedAt)}`
    : 'Refresh live index data';

  return (
    <div className="bg-white dark:bg-[#161920] border border-[#E4E1D8] dark:border-[#282D38] rounded-lg overflow-hidden">
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-[#E4E1D8] dark:divide-[#282D38]">
        {/* Portfolio */}
        <div className="px-4 py-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-medium uppercase tracking-wider text-[#7C848D] dark:text-[#727C8A]">
              Portfolio {latestPortfolio ? `· ${latestPortfolio.date}` : ''}
            </span>
            {alphaYtd !== null && (
              <span className="text-[10px] font-medium text-[#7C848D] dark:text-[#727C8A] tabular-nums">
                α YTD <strong className={pctTone(alphaYtd)}>{formatPct(alphaYtd)}</strong>
              </span>
            )}
          </div>
          <div className="mt-1 flex items-baseline justify-between gap-2">
            <span className="text-lg font-semibold tracking-tight text-[#14171A] dark:text-[#ECEFF4] tabular-nums">
              {formatKr(latestPortfolio?.portfolioValue)}
            </span>
            <span
              className={`text-xs font-medium tabular-nums ${pctTone(
                latestPortfolio?.portfolioPct1d ?? null
              )}`}
            >
              1D {formatPct(latestPortfolio?.portfolioPct1d)}{' '}
              {latestPortfolio?.gainKr !== null && latestPortfolio?.gainKr !== undefined
                ? `(${formatKr(latestPortfolio.gainKr, true)})`
                : ''}
            </span>
          </div>
          <HorizonRow horizons={journalHorizons.portfolio} />
        </div>

        {/* OMXS30 */}
        <div className="px-4 py-3">
          <div className="text-[11px] font-medium uppercase tracking-wider text-[#7C848D] dark:text-[#727C8A]">
            OMXS30
          </div>
          <div className="mt-1 flex items-baseline justify-between gap-2">
            <span className="text-lg font-semibold tracking-tight text-[#14171A] dark:text-[#ECEFF4] tabular-nums">
              {formatNum(omx30Value, 2)}
            </span>
            <span className={`text-xs font-medium tabular-nums ${pctTone(omx30Pct1d)}`}>
              1D {formatPct(omx30Pct1d)}
            </span>
          </div>
          <HorizonRow horizons={omx30Horizons} />
        </div>

        {/* Nasdaq */}
        <div className="px-4 py-3">
          <div className="text-[11px] font-medium uppercase tracking-wider text-[#7C848D] dark:text-[#727C8A]">
            Nasdaq
          </div>
          <div className="mt-1 flex items-baseline justify-between gap-2">
            <span className="text-lg font-semibold tracking-tight text-[#14171A] dark:text-[#ECEFF4] tabular-nums">
              {formatNum(nasdaqValue, 2)}
            </span>
            <span className={`text-xs font-medium tabular-nums ${pctTone(nasdaqPct1d)}`}>
              1D {formatPct(nasdaqPct1d)}
            </span>
          </div>
          <HorizonRow horizons={nasdaqHorizons} />
        </div>

        {/* Gold + USD/SEK badge + Refresh */}
        <div className="px-4 py-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-medium uppercase tracking-wider text-[#7C848D] dark:text-[#727C8A]">
              Gold ($)
            </span>
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="text-[11px] text-[#535B63] dark:text-[#9AA4B2] tabular-nums truncate">
                USD/SEK{' '}
                <strong className="text-[#14171A] dark:text-[#ECEFF4]">
                  {formatNum(usdSekValue, 2)}
                </strong>{' '}
                <span className={pctTone(usdSekPct1d)}>({formatPct(usdSekPct1d)})</span>
              </span>
              <button
                type="button"
                onClick={() => loadIndices(true)}
                disabled={refreshing}
                title={refreshTooltip}
                aria-label="Refresh live index data"
                className={`shrink-0 inline-flex items-center gap-1 h-5 px-1.5 rounded border text-[10px] tabular-nums transition-colors cursor-pointer disabled:opacity-60 ${
                  fetchError
                    ? 'border-[#C23B2B]/40 text-[#C23B2B] dark:border-[#F87171]/40 dark:text-[#F87171] hover:bg-[#C23B2B]/10'
                    : 'border-[#E4E1D8] dark:border-[#2C3240] text-[#7C848D] dark:text-[#9AA4B2] hover:text-[#14171A] dark:hover:text-[#ECEFF4] hover:bg-[#F7F6F2] dark:hover:bg-[#1D212A]'
                }`}
              >
                <RefreshCw className={`w-3 h-3 ${refreshing ? 'animate-spin' : ''}`} />
                {fetchedAt && <span>{formatSyncTimestamp(fetchedAt)}</span>}
              </button>
            </div>
          </div>
          <div className="mt-1 flex items-baseline justify-between gap-2">
            <span className="text-lg font-semibold tracking-tight text-[#A86B0A] dark:text-[#F59E0B] tabular-nums">
              {goldValue !== null && goldValue !== undefined ? `$${formatNum(goldValue, 2)}` : '—'}
            </span>
            <span className={`text-xs font-medium tabular-nums ${pctTone(goldPct1d)}`}>
              1D {formatPct(goldPct1d)}
            </span>
          </div>
          <HorizonRow horizons={goldHorizons} />
        </div>
      </div>
    </div>
  );
};
