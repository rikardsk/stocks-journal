import * as XLSX from 'xlsx';
import type { ComputedEntry, JournalEntry, MarketEvent } from '../types';

export function exportJournal(
  entries: ComputedEntry[],
  events: MarketEvent[],
  format: 'xlsx' | 'csv' = 'xlsx'
) {
  const eventsByDate = new Map<string, string[]>();
  for (const ev of events) {
    const list = eventsByDate.get(ev.date) || [];
    list.push(`[${ev.type}] ${ev.title}`);
    eventsByDate.set(ev.date, list);
  }

  const journalRows = entries.map((e) => ({
    Date: e.date,
    Month: e.monthLabel,
    'OMX30 Index': e.omx30 ?? '',
    'OMX30 %-gain 1D': e.omx30Pct1d !== null ? Number(e.omx30Pct1d.toFixed(2)) : '',
    'Portfolio Value (Kr)': e.portfolioValue ?? '',
    'Portfolio %-gain 1D': e.portfolioPct1d !== null ? Number(e.portfolioPct1d.toFixed(2)) : '',
    'Gain in Kr': e.gainKr !== null ? Math.round(e.gainKr) : '',
    'Cash Flow (Kr)': e.cashFlowKr || '',
    'USD/SEK': e.usdSek ?? '',
    'USD/SEK %-gain 1D': e.usdSekPct1d !== null ? Number(e.usdSekPct1d.toFixed(2)) : '',
    Comments: e.comments,
    'Nasdaq Index': e.nasdaq ?? '',
    'Nasdaq %-gain 1D': e.nasdaqPct1d !== null ? Number(e.nasdaqPct1d.toFixed(2)) : '',
    Gold: e.gold ?? '',
    Events: (eventsByDate.get(e.date) || []).join('; '),
  }));

  const wb = XLSX.utils.book_new();
  const wsJournal = XLSX.utils.json_to_sheet(journalRows);
  XLSX.utils.book_append_sheet(wb, wsJournal, 'Journal');

  if (format === 'xlsx') {
    const eventRows = events.map((ev) => ({
      Date: ev.date,
      Type: ev.type,
      Title: ev.title,
      Impact: ev.impact,
      Notes: ev.notes,
    }));
    const wsEvents = XLSX.utils.json_to_sheet(eventRows);
    XLSX.utils.book_append_sheet(wb, wsEvents, 'Events');
    XLSX.writeFile(wb, `stock-journal-${new Date().toISOString().slice(0, 10)}.xlsx`);
  } else {
    XLSX.writeFile(wb, `stock-journal-${new Date().toISOString().slice(0, 10)}.csv`, {
      bookType: 'csv',
    });
  }
}

function excelSerialToISO(serial: number): string | null {
  if (!Number.isFinite(serial) || serial < 20000 || serial > 90000) return null;
  const utcDays = Math.floor(serial - 25569);
  const date = new Date(utcDays * 86400 * 1000);
  if (Number.isNaN(date.getTime())) return null;
  return date.toISOString().slice(0, 10);
}

function parseFlexibleDate(val: unknown): string | null {
  if (val === null || val === undefined || val === '') return null;
  if (typeof val === 'number') {
    return excelSerialToISO(val);
  }
  if (val instanceof Date && !Number.isNaN(val.getTime())) {
    return val.toISOString().slice(0, 10);
  }
  const str = String(val).trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(str)) {
    return str.slice(0, 10);
  }
  // Handle DD/MM/YYYY or MM/DD/YYYY or YYYY/MM/DD
  const parsed = new Date(str);
  if (!Number.isNaN(parsed.getTime())) {
    return parsed.toISOString().slice(0, 10);
  }
  return null;
}

function parseFlexibleNumber(val: unknown): number | null {
  if (val === null || val === undefined || val === '') return null;
  if (typeof val === 'number') return Number.isFinite(val) ? val : null;
  // Clean Swedish/European formatting: spaces, "kr", "$", commas as decimals
  let str = String(val)
    .replace(/\u00a0/g, ' ')
    .replace(/kr|sek|\$|%/gi, '')
    .replace(/\s+/g, '')
    .trim();
  if (!str) return null;
  // If there's both '.' and ',', assume ',' is thousands or decimal based on position
  if (str.includes(',') && str.includes('.')) {
    if (str.lastIndexOf(',') > str.lastIndexOf('.')) {
      str = str.replace(/\./g, '').replace(',', '.');
    } else {
      str = str.replace(/,/g, '');
    }
  } else if (str.includes(',')) {
    str = str.replace(',', '.');
  }
  const n = Number(str);
  return Number.isFinite(n) ? n : null;
}

function matchKey(headers: string[], patterns: RegExp[]): string | undefined {
  for (const p of patterns) {
    const found = headers.find((h) => p.test(h.toLowerCase().trim()));
    if (found) return found;
  }
  return undefined;
}

export async function parseSpreadsheetFile(file: File): Promise<Partial<JournalEntry>[]> {
  const buffer = await file.arrayBuffer();
  const wb = XLSX.read(buffer, { type: 'array', cellDates: true });
  const sheetName = wb.SheetNames[0];
  const sheet = wb.Sheets[sheetName];
  const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: '' });

  if (rawRows.length === 0) return [];
  const headers = Object.keys(rawRows[0]);

  const dateCol = matchKey(headers, [/^date$/, /datum/, /date/]);
  const omxCol = matchKey(headers, [/^omx30$/, /^omxs30$/, /omx.*index/, /^omx(?!.*%)/]);
  const portfolioCol = matchKey(headers, [/portfolio.*value/, /portfölj/, /portfolio(?!.*%)/]);
  const cashFlowCol = matchKey(headers, [/cash\s*flow/, /insättning/, /deposit/]);
  const usdSekCol = matchKey(headers, [/^usd\/sek$/, /usd.*sek(?!.*%)/, /usdsek/]);
  const nasdaqCol = matchKey(headers, [/^nasdaq$/, /nasdaq.*index/, /nasdaq(?!.*%)/]);
  const goldCol = matchKey(headers, [/^gold$/, /guld/, /gold(?!.*%)/]);
  const commentsCol = matchKey(headers, [/comment/, /kommentar/, /note/, /anteckning/]);

  const parsed: Partial<JournalEntry>[] = [];

  for (const row of rawRows) {
    const date = dateCol ? parseFlexibleDate(row[dateCol]) : null;
    if (!date) continue;

    // Skip weekend rows (Sat/Sun) that have no market/portfolio data
    const dayOfWeek = new Date(`${date}T12:00:00Z`).getUTCDay();
    const omx30 = omxCol ? parseFlexibleNumber(row[omxCol]) : null;
    const portfolioValue = portfolioCol ? parseFlexibleNumber(row[portfolioCol]) : null;
    const cashFlowKr = cashFlowCol ? parseFlexibleNumber(row[cashFlowCol]) ?? 0 : 0;
    const usdSek = usdSekCol ? parseFlexibleNumber(row[usdSekCol]) : null;
    const nasdaq = nasdaqCol ? parseFlexibleNumber(row[nasdaqCol]) : null;
    const gold = goldCol ? parseFlexibleNumber(row[goldCol]) : null;
    const comments = commentsCol ? String(row[commentsCol] ?? '').trim() : '';

    if (
      (dayOfWeek === 0 || dayOfWeek === 6) &&
      omx30 === null &&
      portfolioValue === null &&
      usdSek === null &&
      nasdaq === null &&
      gold === null
    ) {
      continue;
    }

    parsed.push({
      date,
      omx30,
      portfolioValue,
      cashFlowKr,
      usdSek,
      nasdaq,
      gold,
      comments,
    });
  }

  return parsed;
}
