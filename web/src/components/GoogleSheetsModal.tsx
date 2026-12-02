import { Check, Copy, ExternalLink, FileSpreadsheet, Loader2, Upload, X } from 'lucide-react';
import { useState } from 'react';
import {
  authorizeGoogleSheets,
  cardsToTsv,
  pushCardsToGoogleSheet,
  readCardsFromGoogleSheetOAuth,
  readCardsFromPublicGoogleSheetUrl,
} from '../lib/googleSheets';
import { CompanyCardData } from '../lib/types';

interface GoogleSheetsModalProps {
  isOpen: boolean;
  cardsToSync: CompanyCardData[];
  onClose: () => void;
  onImportCards: (cards: CompanyCardData[]) => Promise<void>;
}

export function GoogleSheetsModal({
  isOpen,
  cardsToSync,
  onClose,
  onImportCards,
}: GoogleSheetsModalProps) {
  const [sheetUrlOrId, setSheetUrlOrId] = useState(
    () => localStorage.getItem('leadit_sheet_url') || localStorage.getItem('leadfit_sheet_url') || ''
  );
  const [loadingAction, setLoadingAction] = useState<'push' | 'pull_oauth' | 'pull_public' | null>(
    null
  );
  const [createdSheetUrl, setCreatedSheetUrl] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copiedTsv, setCopiedTsv] = useState(false);

  if (!isOpen) return null;

  const persistSheetInput = (val: string) => {
    setSheetUrlOrId(val);
    localStorage.setItem('leadit_sheet_url', val);
  };

  const handlePushToSheet = async () => {
    if (cardsToSync.length === 0) {
      setError('No company cards available to sync yet.');
      return;
    }
    setLoadingAction('push');
    setError(null);
    setStatusMessage(null);
    try {
      const token = await authorizeGoogleSheets();
      const { spreadsheetUrl } = await pushCardsToGoogleSheet(token, cardsToSync, sheetUrlOrId);
      persistSheetInput(spreadsheetUrl);
      setCreatedSheetUrl(spreadsheetUrl);
      setStatusMessage(`Synced ${cardsToSync.length} categorized cards to Google Sheets.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Google Sheets sync failed');
    } finally {
      setLoadingAction(null);
    }
  };

  const handlePullOAuth = async () => {
    setLoadingAction('pull_oauth');
    setError(null);
    setStatusMessage(null);
    try {
      const token = await authorizeGoogleSheets();
      const imported = await readCardsFromGoogleSheetOAuth(token, sheetUrlOrId);
      if (imported.length === 0) {
        throw new Error('No company rows found in that Google Sheet.');
      }
      await onImportCards(imported);
      setStatusMessage(`Imported ${imported.length} cards from Google Sheets into your workspace.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to read Google Sheet');
    } finally {
      setLoadingAction(null);
    }
  };

  const handlePullPublic = async () => {
    setLoadingAction('pull_public');
    setError(null);
    setStatusMessage(null);
    try {
      const imported = await readCardsFromPublicGoogleSheetUrl(sheetUrlOrId);
      await onImportCards(imported);
      setStatusMessage(`Created ${imported.length} cards from your Google Sheet!`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Public Sheet import failed');
    } finally {
      setLoadingAction(null);
    }
  };

  const handleCopyTsv = async () => {
    if (cardsToSync.length === 0) return;
    await navigator.clipboard.writeText(cardsToTsv(cardsToSync));
    setCopiedTsv(true);
    setTimeout(() => setCopiedTsv(false), 1800);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
      <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
              <FileSpreadsheet className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-slate-900">Google Sheets Sync &amp; Import</h2>
              <p className="text-xs text-slate-500">
                Push categorized companies to Google Sheets or build cards from a Sheet.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Google Sheets modal"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-5 space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700">
              Google Sheet URL or Spreadsheet ID
            </label>
            <input
              type="text"
              value={sheetUrlOrId}
              onChange={(e) => persistSheetInput(e.target.value)}
              placeholder="Leave blank to create a new Google Sheet, or paste URL to update/import..."
              className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-xs text-slate-900 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 focus:outline-none"
            />
          </div>

          <div className="grid gap-2.5 sm:grid-cols-2">
            <button
              type="button"
              disabled={loadingAction !== null || cardsToSync.length === 0}
              onClick={handlePushToSheet}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-emerald-700 disabled:opacity-60"
            >
              {loadingAction === 'push' ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Upload className="h-4 w-4" />
              )}
              Sync {cardsToSync.length} Cards to Sheet
            </button>

            <button
              type="button"
              disabled={loadingAction !== null || cardsToSync.length === 0}
              onClick={handleCopyTsv}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
            >
              {copiedTsv ? (
                <>
                  <Check className="h-4 w-4 text-emerald-600" />
                  Copied for Paste!
                </>
              ) : (
                <>
                  <Copy className="h-4 w-4" />
                  Copy Rows (Ctrl+V in Sheet)
                </>
              )}
            </button>
          </div>

          <div className="border-t border-slate-100 pt-4">
            <p className="mb-2 text-xs font-semibold text-slate-700">
              Load / Create Cards From Google Sheet
            </p>
            <div className="grid gap-2 sm:grid-cols-2">
              <button
                type="button"
                disabled={loadingAction !== null || !sheetUrlOrId.trim()}
                onClick={handlePullPublic}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800 transition hover:bg-emerald-100 disabled:opacity-50"
              >
                {loadingAction === 'pull_public' && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Import Public Sheet URL
              </button>

              <button
                type="button"
                disabled={loadingAction !== null || !sheetUrlOrId.trim()}
                onClick={handlePullOAuth}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
              >
                {loadingAction === 'pull_oauth' && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Import Private Sheet (Google)
              </button>
            </div>
          </div>

          {statusMessage && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-800">
              <p>{statusMessage}</p>
              {createdSheetUrl && (
                <a
                  href={createdSheetUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-1 inline-flex items-center gap-1 font-semibold text-emerald-700 underline"
                >
                  Open Google Sheet <ExternalLink className="h-3 w-3" />
                </a>
              )}
            </div>
          )}

          {error && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700">
              {error}
            </div>
          )}

          <p className="text-[11px] text-slate-400">
            Tip: Direct OAuth sync uses the Google Sheets API on project <code>leadfit-a84e5</code>.
            If you haven&apos;t enabled Google Sheets API in Google Cloud Console yet, use{' '}
            <strong>Copy Rows</strong> or <strong>Import Public Sheet URL</strong>.
          </p>
        </div>
      </div>
    </div>
  );
}
