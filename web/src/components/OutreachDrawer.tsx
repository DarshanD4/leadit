import { Check, Copy, ExternalLink, Loader2, Mail, MessageSquare, Pencil, Phone, Sparkles, Wand2, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useAuth } from '../hooks/useAuth';
import { useSenderIdentity } from '../hooks/useSenderIdentity';
import { generateOutreach } from '../lib/api';
import { CompanyCardData, OfferProfile, OutreachDrafts } from '../lib/types';

interface OutreachDrawerProps {
  card: CompanyCardData | null;
  offerProfile: OfferProfile | null;
  onClose: () => void;
  onSaveDrafts: (webId: string, drafts: OutreachDrafts) => Promise<void>;
}

type ChannelTab = 'email' | 'linkedin' | 'call';

export function OutreachDrawer({
  card,
  offerProfile,
  onClose,
  onSaveDrafts,
}: OutreachDrawerProps) {
  const { user } = useAuth();
  const { senderName, senderEmail, saveSenderIdentity } = useSenderIdentity(user);
  const [activeTab, setActiveTab] = useState<ChannelTab>('email');
  const [editingSender, setEditingSender] = useState(false);
  const [draftSenderName, setDraftSenderName] = useState(senderName);
  const [draftSenderEmail, setDraftSenderEmail] = useState(senderEmail);
  const [drafts, setDrafts] = useState<OutreachDrafts>({
    emailSubject: '',
    emailBody: '',
    linkedinMessage: '',
    callScript: '',
    factsUsed: [],
  });
  const [customInstruction, setCustomInstruction] = useState('');
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  useEffect(() => {
    setDraftSenderName(senderName);
    setDraftSenderEmail(senderEmail);
  }, [senderName, senderEmail]);

  useEffect(() => {
    if (!card) return;
    setError(null);
    setCustomInstruction('');
    setEditingSender(false);

    if (card.outreachDrafts) {
      setDrafts(card.outreachDrafts);
      return;
    }

    if (user && offerProfile) {
      setGenerating(true);
      user
        .getIdToken()
        .then((token) =>
          generateOutreach(card, offerProfile, token, undefined, senderName, senderEmail)
        )
        .then(async (generated) => {
          setDrafts(generated);
          await onSaveDrafts(card.webId, generated);
        })
        .catch((err) => {
          setError(err instanceof Error ? err.message : 'Failed to generate outreach drafts');
        })
        .finally(() => setGenerating(false));
    }
  }, [card?.webId]);

  if (!card) return null;

  const recipientEmail =
    card.founderAndLeadership.find((f) => f.priorityRank === 'primary' && f.email)?.email ||
    card.founderAndLeadership.find((f) => f.email && f.email.includes('@'))?.email ||
    card.socialsAndContact?.generalEmail ||
    '';

  const mailtoHref = `mailto:${encodeURIComponent(recipientEmail)}?subject=${encodeURIComponent(
    drafts.emailSubject || ''
  )}&body=${encodeURIComponent(drafts.emailBody || '')}`;

  const handleRegenerate = async () => {
    if (!user || !offerProfile) return;
    setGenerating(true);
    setError(null);
    try {
      const token = await user.getIdToken();
      const updated = await generateOutreach(
        card,
        offerProfile,
        token,
        customInstruction.trim() || undefined,
        senderName,
        senderEmail
      );
      setDrafts(updated);
      await onSaveDrafts(card.webId, updated);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Regeneration failed');
    } finally {
      setGenerating(false);
    }
  };

  const handleSaveSender = async () => {
    await saveSenderIdentity({
      senderName: draftSenderName,
      senderEmail: draftSenderEmail,
    });
    setEditingSender(false);
  };

  const copyText = async (val: string, key: string) => {
    await navigator.clipboard.writeText(val);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1500);
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/50 backdrop-blur-xs">
      <div className="flex h-full w-full max-w-xl flex-col bg-white shadow-2xl">
        <div className="flex items-start justify-between border-b border-slate-200 px-6 py-4">
          <div>
            <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
              <Sparkles className="h-4 w-4 text-indigo-600" />
              Outreach Studio — {card.companyName}
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Evidence-backed Cold Email, LinkedIn DM &amp; Call Script grounded in{' '}
              {card.webId} signals.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close outreach studio"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-6">
          {/* Sender Identity Bar */}
          <div className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <span className="font-semibold text-slate-700">Sending as: </span>
                <span className="font-medium text-slate-900">{senderName}</span>
                {senderEmail && (
                  <span className="ml-1 text-slate-500">&lt;{senderEmail}&gt;</span>
                )}
              </div>
              <button
                type="button"
                onClick={() => setEditingSender((prev) => !prev)}
                className="inline-flex shrink-0 items-center gap-1 font-medium text-indigo-600 hover:underline"
              >
                <Pencil className="h-3 w-3" />
                {editingSender ? 'Cancel' : 'Edit'}
              </button>
            </div>
            {editingSender && (
              <div className="mt-2.5 grid gap-2 border-t border-slate-200 pt-2.5 sm:grid-cols-2">
                <input
                  type="text"
                  value={draftSenderName}
                  onChange={(e) => setDraftSenderName(e.target.value)}
                  placeholder="Your name"
                  aria-label="Sender display name"
                  className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-indigo-500 focus:outline-none"
                />
                <div className="flex gap-1.5">
                  <input
                    type="email"
                    value={draftSenderEmail}
                    onChange={(e) => setDraftSenderEmail(e.target.value)}
                    placeholder="you@domain.com"
                    aria-label="Sender reply-to email"
                    className="min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-indigo-500 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleSaveSender}
                    className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700"
                  >
                    Save
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Channel Tabs */}
          <div className="inline-flex rounded-xl border border-slate-200 bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => setActiveTab('email')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                activeTab === 'email' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600'
              }`}
            >
              <Mail className="h-3.5 w-3.5 text-indigo-600" />
              Cold Email
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('linkedin')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                activeTab === 'linkedin'
                  ? 'bg-white text-slate-900 shadow-2xs'
                  : 'text-slate-600'
              }`}
            >
              <MessageSquare className="h-3.5 w-3.5 text-sky-600" />
              LinkedIn DM
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('call')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                activeTab === 'call' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600'
              }`}
            >
              <Phone className="h-3.5 w-3.5 text-emerald-600" />
              Call Script
            </button>
          </div>

          {generating && (
            <div className="flex items-center gap-2 rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-3 text-xs font-medium text-indigo-700">
              <Loader2 className="h-4 w-4 animate-spin" />
              Drafting personalized outreach from observed company signals...
            </div>
          )}

          {error && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700">
              {error}
            </div>
          )}

          {activeTab === 'email' && (
            <div className="space-y-3">
              <div>
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold text-slate-700">Subject Line</label>
                  <button
                    type="button"
                    onClick={() => copyText(drafts.emailSubject, 'subject')}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-indigo-600 hover:underline"
                  >
                    {copiedKey === 'subject' ? (
                      <Check className="h-3 w-3 text-emerald-600" />
                    ) : (
                      <Copy className="h-3 w-3" />
                    )}
                    Copy
                  </button>
                </div>
                <input
                  type="text"
                  value={drafts.emailSubject}
                  onChange={(e) => setDrafts({ ...drafts, emailSubject: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
                />
              </div>

              <div>
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold text-slate-700">Email Body</label>
                  <div className="flex items-center gap-3">
                    <a
                      href={mailtoHref}
                      className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700 hover:underline"
                    >
                      <ExternalLink className="h-3 w-3" />
                      Open in Mail App
                    </a>
                    <button
                      type="button"
                      onClick={() =>
                        copyText(`Subject: ${drafts.emailSubject}\n\n${drafts.emailBody}`, 'email')
                      }
                      className="inline-flex items-center gap-1 text-[11px] font-medium text-indigo-600 hover:underline"
                    >
                      {copiedKey === 'email' ? (
                        <Check className="h-3 w-3 text-emerald-600" />
                      ) : (
                        <Copy className="h-3 w-3" />
                      )}
                      Copy Full Email
                    </button>
                  </div>
                </div>
                <textarea
                  rows={8}
                  value={drafts.emailBody}
                  onChange={(e) => setDrafts({ ...drafts, emailBody: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm leading-relaxed text-slate-900 focus:border-indigo-500 focus:outline-none"
                />
              </div>
            </div>
          )}

          {activeTab === 'linkedin' && (
            <div>
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold text-slate-700">LinkedIn Message</label>
                <button
                  type="button"
                  onClick={() => copyText(drafts.linkedinMessage, 'linkedin')}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-indigo-600 hover:underline"
                >
                  {copiedKey === 'linkedin' ? (
                    <Check className="h-3 w-3 text-emerald-600" />
                  ) : (
                    <Copy className="h-3 w-3" />
                  )}
                  Copy DM
                </button>
              </div>
              <textarea
                rows={6}
                value={drafts.linkedinMessage}
                onChange={(e) => setDrafts({ ...drafts, linkedinMessage: e.target.value })}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm leading-relaxed text-slate-900 focus:border-indigo-500 focus:outline-none"
              />
            </div>
          )}

          {activeTab === 'call' && (
            <div>
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold text-slate-700">Call Opener &amp; Questions</label>
                <button
                  type="button"
                  onClick={() => copyText(drafts.callScript, 'call')}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-indigo-600 hover:underline"
                >
                  {copiedKey === 'call' ? (
                    <Check className="h-3 w-3 text-emerald-600" />
                  ) : (
                    <Copy className="h-3 w-3" />
                  )}
                  Copy Script
                </button>
              </div>
              <textarea
                rows={8}
                value={drafts.callScript}
                onChange={(e) => setDrafts({ ...drafts, callScript: e.target.value })}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm leading-relaxed text-slate-900 focus:border-indigo-500 focus:outline-none"
              />
            </div>
          )}

          {/* Evidence Provenance */}
          {drafts.factsUsed && drafts.factsUsed.length > 0 && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3.5">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-emerald-900">
                Research Facts Used in Drafts
              </p>
              <ul className="mt-1.5 space-y-1 text-xs text-emerald-800">
                {drafts.factsUsed.map((fact, idx) => (
                  <li key={idx} className="flex gap-1.5">
                    <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-emerald-600" />
                    <span>{fact}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Custom Tailoring */}
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
            <label className="block text-xs font-semibold text-slate-700">
              Tailor or Regenerate Drafts
            </label>
            <div className="mt-2 flex gap-2">
              <input
                type="text"
                value={customInstruction}
                onChange={(e) => setCustomInstruction(e.target.value)}
                placeholder='e.g., "Make shorter for WhatsApp" or "Focus on CTO ROI"'
                className="flex-1 rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900 focus:border-indigo-500 focus:outline-none"
              />
              <button
                type="button"
                disabled={generating}
                onClick={handleRegenerate}
                className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
              >
                <Wand2 className="h-3.5 w-3.5" />
                Regenerate
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
