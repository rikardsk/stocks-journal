import React, { useRef, useState } from 'react';
import { Upload, Download, FileSpreadsheet, X, CheckCircle2, AlertCircle } from 'lucide-react';
import type { ComputedEntry, JournalEntry, MarketEvent } from '../types';
import { exportJournal, parseSpreadsheetFile } from '../utils/excel';
import { api } from '../utils/api';

interface ImportExportModalProps {
  open: boolean;
  onClose: () => void;
  entries: ComputedEntry[];
  events: MarketEvent[];
  onImported: (entries: JournalEntry[]) => void;
}

export const ImportExportModal: React.FC<ImportExportModalProps> = ({
  open,
  onClose,
  entries,
  events,
  onImported,
}) => {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [previewRows, setPreviewRows] = useState<Partial<JournalEntry>[]>([]);
  const [fileName, setFileName] = useState<string>('');
  const [mode, setMode] = useState<'merge' | 'replace'>('merge');
  const [importing, setImporting] = useState(false);
  const [message, setMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  if (!open) return null;

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setMessage(null);
    setFileName(file.name);
    try {
      const parsed = await parseSpreadsheetFile(file);
      if (parsed.length === 0) {
        setPreviewRows([]);
        setMessage({
          type: 'err',
          text: 'No valid rows with a Date column were found. Make sure the first sheet has headers like Date, OMX30, Portfolio Value, USD/SEK, Nasdaq, Gold.',
        });
      } else {
        setPreviewRows(parsed);
      }
    } catch (err) {
      setMessage({
        type: 'err',
        text: err instanceof Error ? err.message : 'Failed to parse spreadsheet.',
      });
    }
  };

  const handleImport = async () => {
    if (previewRows.length === 0) return;
    setImporting(true);
    setMessage(null);
    try {
      const res = await api.bulkImportEntries(previewRows, mode);
      onImported(res.entries);
      setMessage({
        type: 'ok',
        text: `Imported ${res.added} new and updated ${res.updated} existing entries.`,
      });
      setPreviewRows([]);
      setFileName('');
    } catch (err) {
      setMessage({
        type: 'err',
        text: err instanceof Error ? err.message : 'Import failed.',
      });
    } finally {
      setImporting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[2px] flex items-center justify-center p-4">
      <div className="bg-white dark:bg-[#161920] border border-[#E4E1D8] dark:border-[#282D38] rounded-xl shadow-xl max-w-2xl w-full overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[#E4E1D8] dark:border-[#282D38] flex items-center justify-between bg-[#FAF9F6] dark:bg-[#1A1E26]">
          <div className="flex items-center gap-2">
            <FileSpreadsheet className="w-4 h-4 text-[#0D7A5F] dark:text-[#34D399]" />
            <h2 className="text-sm font-semibold text-[#14171A] dark:text-[#ECEFF4]">
              Excel &amp; CSV Import / Export
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded hover:bg-[#EEECE5] dark:hover:bg-[#282E3A] text-[#535B63] dark:text-[#9AA4B2] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-5 max-h-[80vh] overflow-y-auto">
          {/* Export section */}
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#535B63] dark:text-[#9AA4B2] mb-2">
              Export Backup
            </h3>
            <p className="text-xs text-[#7C848D] dark:text-[#727C8A] mb-3">
              Download your full journal (with all calculated 1D % gains, Kr gains, and events) anytime.
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => exportJournal(entries, events, 'xlsx')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-md bg-[#14171A] dark:bg-[#ECEFF4] text-white dark:text-[#0F1115] hover:bg-[#272D33] dark:hover:bg-white cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Export Excel (.xlsx)
              </button>
              <button
                type="button"
                onClick={() => exportJournal(entries, events, 'csv')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-md border border-[#E4E1D8] dark:border-[#2C3240] bg-white dark:bg-[#1D212A] text-[#14171A] dark:text-[#ECEFF4] hover:bg-[#F7F6F2] dark:hover:bg-[#252A36] cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Export CSV (.csv)
              </button>
            </div>
          </div>

          <hr className="border-[#EEECE5] dark:border-[#232833]" />

          {/* Import section */}
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#535B63] dark:text-[#9AA4B2] mb-2">
              Import Existing Excel / CSV Journal
            </h3>
            <p className="text-xs text-[#7C848D] dark:text-[#727C8A] mb-3">
              Drop your existing spreadsheet. Columns like{' '}
              <code className="bg-[#F1EFE9] dark:bg-[#1D212A] px-1 rounded">Date</code>,{' '}
              <code className="bg-[#F1EFE9] dark:bg-[#1D212A] px-1 rounded">OMX30</code>,{' '}
              <code className="bg-[#F1EFE9] dark:bg-[#1D212A] px-1 rounded">Portfolio Value</code>,{' '}
              <code className="bg-[#F1EFE9] dark:bg-[#1D212A] px-1 rounded">USD/SEK</code>,{' '}
              <code className="bg-[#F1EFE9] dark:bg-[#1D212A] px-1 rounded">Nasdaq</code>,{' '}
              <code className="bg-[#F1EFE9] dark:bg-[#1D212A] px-1 rounded">Gold</code>, and{' '}
              <code className="bg-[#F1EFE9] dark:bg-[#1D212A] px-1 rounded">Comments</code> are detected automatically — all 1-day % and Kr gains recalculate automatically.
            </p>

            <input
              ref={fileRef}
              type="file"
              accept=".xlsx,.xls,.csv"
              onChange={handleFileChange}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="w-full border border-dashed border-[#C7C2B6] dark:border-[#3A4152] hover:border-[#0D7A5F] dark:hover:border-[#34D399] bg-[#FAF9F6] dark:bg-[#1A1E26] hover:bg-[#0D7A5F]/5 dark:hover:bg-[#34D399]/10 rounded-lg p-5 text-center transition-colors cursor-pointer"
            >
              <Upload className="w-5 h-5 text-[#535B63] dark:text-[#9AA4B2] mx-auto mb-1.5" />
              <div className="text-xs font-medium text-[#14171A] dark:text-[#ECEFF4]">
                {fileName ? `Selected: ${fileName}` : 'Click to choose an .xlsx, .xls, or .csv file'}
              </div>
              <div className="text-[11px] text-[#7C848D] dark:text-[#727C8A] mt-0.5">
                Parsed locally in your browser before saving to your local journal database
              </div>
            </button>

            {previewRows.length > 0 && (
              <div className="mt-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-medium text-[#14171A] dark:text-[#ECEFF4]">
                    Ready to import <strong>{previewRows.length}</strong> rows (showing first 5):
                  </span>
                  <div className="flex items-center gap-3 text-xs text-[#535B63] dark:text-[#9AA4B2]">
                    <label className="inline-flex items-center gap-1 cursor-pointer">
                      <input
                        type="radio"
                        name="importMode"
                        checked={mode === 'merge'}
                        onChange={() => setMode('merge')}
                        className="accent-[#0D7A5F]"
                      />
                      Merge by date
                    </label>
                    <label className="inline-flex items-center gap-1 cursor-pointer">
                      <input
                        type="radio"
                        name="importMode"
                        checked={mode === 'replace'}
                        onChange={() => setMode('replace')}
                        className="accent-[#C23B2B]"
                      />
                      Replace all existing
                    </label>
                  </div>
                </div>

                <div className="overflow-x-auto border border-[#E4E1D8] dark:border-[#282D38] rounded-md">
                  <table className="w-full text-[11px]">
                    <thead className="bg-[#F7F6F2] dark:bg-[#1D212A] text-[#535B63] dark:text-[#9AA4B2] border-b border-[#E4E1D8] dark:border-[#282D38]">
                      <tr>
                        <th className="text-left px-2 py-1.5">Date</th>
                        <th className="text-right px-2 py-1.5">OMX30</th>
                        <th className="text-right px-2 py-1.5">Portfolio</th>
                        <th className="text-right px-2 py-1.5">USD/SEK</th>
                        <th className="text-right px-2 py-1.5">Nasdaq</th>
                        <th className="text-right px-2 py-1.5">Gold</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#EEECE5] dark:divide-[#232833] text-[#14171A] dark:text-[#ECEFF4] tabular-nums">
                      {previewRows.slice(0, 5).map((r, i) => (
                        <tr key={`${r.date}-${i}`}>
                          <td className="px-2 py-1">{r.date}</td>
                          <td className="px-2 py-1 text-right">{r.omx30 ?? '—'}</td>
                          <td className="px-2 py-1 text-right">{r.portfolioValue ?? '—'}</td>
                          <td className="px-2 py-1 text-right">{r.usdSek ?? '—'}</td>
                          <td className="px-2 py-1 text-right">{r.nasdaq ?? '—'}</td>
                          <td className="px-2 py-1 text-right">{r.gold ?? '—'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="flex justify-end">
                  <button
                    type="button"
                    disabled={importing}
                    onClick={handleImport}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-md bg-[#0D7A5F] hover:bg-[#0A644E] dark:bg-[#34D399] dark:hover:bg-[#10B981] text-white dark:text-[#0F1115] cursor-pointer disabled:opacity-60"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    {importing ? 'Importing…' : `Import ${previewRows.length} Entries`}
                  </button>
                </div>
              </div>
            )}

            {message && (
              <div
                className={`mt-3 text-xs px-3 py-2 rounded-md flex items-center gap-2 ${
                  message.type === 'ok'
                    ? 'bg-[#0D7A5F]/10 dark:bg-[#34D399]/15 text-[#0D7A5F] dark:text-[#34D399]'
                    : 'bg-[#C23B2B]/10 dark:bg-[#F87171]/15 text-[#C23B2B] dark:text-[#F87171]'
                }`}
              >
                {message.type === 'ok' ? (
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                ) : (
                  <AlertCircle className="w-4 h-4 shrink-0" />
                )}
                <span>{message.text}</span>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
