import { ListChecks, Mail, Phone, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { normalizePipelineStatus } from '../hooks/useSavedCards';
import { CompanyCardData, PipelineStatus } from '../lib/types';

interface CardDetailModalProps {
  card: CompanyCardData | null;
  onClose: () => void;
  onSaveNotes: (webId: string, notes: string, nextAction?: string) => Promise<void>;
  onStatusChange: (webId: string, status: PipelineStatus) => Promise<void>;
}

export function CardDetailModal({
  card,
  onClose,
  onSaveNotes,
  onStatusChange,
}: CardDetailModalProps) {
  const [notes, setNotes] = useState('');
  const [nextAction, setNextAction] = useState('');
  const [status, setStatus] = useState<PipelineStatus>('Discovered');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (card) {
      setNotes(card.notes || '');
      setNextAction(card.nextAction || '');
      setStatus(normalizePipelineStatus(card.pipelineStatus));
    }
  }, [card]);

  if (!card) return null;

  const handleSave = async () => {
    setSaving(true);
    try {
      await Promise.all([
        onSaveNotes(card.webId, notes, nextAction),
        status !== normalizePipelineStatus(card.pipelineStatus)
          ? onStatusChange(card.webId, status)
          : Promise.resolve(),
      ]);
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-900/50 p-4 backdrop-blur-xs">
      <div className="my-6 max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="text-lg font-bold text-slate-900">{card.companyName}</h2>
            <p className="text-xs text-slate-500">
              {card.webId} · {card.category || card.industry}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close notes modal"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {(card.socialsAndContact.phoneNumber || card.socialsAndContact.generalEmail) && (
          <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
            {card.socialsAndContact.phoneNumber && (
              <a
                href={`tel:${card.socialsAndContact.phoneNumber}`}
                className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2.5 py-1 font-medium text-emerald-800 ring-1 ring-emerald-200"
              >
                <Phone className="h-3.5 w-3.5" />
                {card.socialsAndContact.phoneNumber}
              </a>
            )}
            {card.socialsAndContact.generalEmail && (
              <a
                href={`mailto:${card.socialsAndContact.generalEmail}`}
                className="inline-flex items-center gap-1 rounded-lg bg-indigo-50 px-2.5 py-1 font-medium text-indigo-800 ring-1 ring-indigo-200"
              >
                <Mail className="h-3.5 w-3.5" />
                {card.socialsAndContact.generalEmail}
              </a>
            )}
          </div>
        )}

        {card.strategyAndAlignment.salesFunnel &&
          card.strategyAndAlignment.salesFunnel.length > 0 && (
            <div className="mt-4 rounded-xl border border-indigo-200 bg-indigo-50/40 p-3.5">
              <h3 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-indigo-950">
                <ListChecks className="h-4 w-4 text-indigo-600" />
                7-Step Sales &amp; Marketing Funnel Strategy
              </h3>
              <ol className="mt-2.5 space-y-2">
                {card.strategyAndAlignment.salesFunnel.map((step) => (
                  <li
                    key={step.stepNumber}
                    className="rounded-lg border border-indigo-100 bg-white p-2.5 text-xs"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-1.5">
                      <span className="font-semibold text-slate-900">
                        {step.stepNumber}. {step.stageName}
                      </span>
                      <span className="text-[10px] font-medium text-indigo-700">
                        {step.channel} · {step.targetRole}
                      </span>
                    </div>
                    {step.goal && (
                      <p className="mt-0.5 text-[11px] font-medium text-slate-600">
                        Goal: {step.goal}
                      </p>
                    )}
                    <p className="mt-0.5 text-[11px] text-slate-700">{step.actionPlan}</p>
                  </li>
                ))}
              </ol>
            </div>
          )}

        <div className="mt-5 space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-700">Pipeline Stage</label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as PipelineStatus)}
              className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
            >
              <option value="Discovered">Discovered</option>
              <option value="Qualified">Qualified</option>
              <option value="Contacted">Contacted</option>
              <option value="Replied">Replied</option>
              <option value="Meeting">Meeting</option>
              <option value="Customer">Customer</option>
              <option value="Lost">Lost</option>
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700">Next Action</label>
            <input
              type="text"
              value={nextAction}
              onChange={(e) => setNextAction(e.target.value)}
              placeholder="e.g., Follow up with Karthikeyan on LinkedIn on Tuesday"
              className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700">
              Outreach &amp; Call Notes
            </label>
            <textarea
              rows={4}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Track outreach dates, replies, warm intros, or blockers..."
              className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={handleSave}
              className="rounded-xl bg-indigo-600 px-5 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
            >
              {saving ? 'Saving...' : 'Save Notes'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
