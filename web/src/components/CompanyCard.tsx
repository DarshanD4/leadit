import {
  BarChart3,
  Bookmark,
  BookmarkCheck,
  Building2,
  Calendar,
  Check,
  ChevronDown,
  ChevronUp,
  Compass,
  Copy,
  ExternalLink,
  FileText,
  Globe,
  ListChecks,
  Mail,
  MapPin,
  Phone,
  Send,
  Sparkles,
  Trash2,
  TrendingUp,
  Users,
} from 'lucide-react';
import { useState } from 'react';
import { normalizePipelineStatus } from '../hooks/useSavedCards';
import { CompanyCardData, EmailSource, PipelineStatus } from '../lib/types';

function LinkedinIcon({ className = 'h-3.5 w-3.5' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M19 3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14m-.5 15.5v-5.3a3.26 3.26 0 0 0-3.26-3.26c-.85 0-1.84.52-2.28 1.3v-1.11h-2.79v8.37h2.79v-4.93c0-.77.62-1.4 1.39-1.4a1.4 1.4 0 0 1 1.4 1.4v4.93h2.75M6.88 8.56a1.68 1.68 0 0 0 1.68-1.68c0-.93-.75-1.69-1.68-1.69a1.69 1.69 0 0 0-1.69 1.69c0 .93.76 1.68 1.69 1.68m1.39 9.94v-8.37H5.5v8.37h2.77Z" />
    </svg>
  );
}

function InstagramIcon({ className = 'h-3.5 w-3.5' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M7.8 2h8.4C19.4 2 22 4.6 22 7.8v8.4a5.8 5.8 0 0 1-5.8 5.8H7.8C4.6 22 2 19.4 2 16.2V7.8A5.8 5.8 0 0 1 7.8 2m-.2 2A3.6 3.6 0 0 0 4 7.6v8.8C4 18.39 5.61 20 7.6 20h8.8a3.6 3.6 0 0 0 3.6-3.6V7.6C20 5.61 18.39 4 16.4 4H7.6m9.65 1.5a1.25 1.25 0 0 1 1.25 1.25A1.25 1.25 0 0 1 17.25 8 1.25 1.25 0 0 1 16 6.75a1.25 1.25 0 0 1 1.25-1.25M12 7a5 5 0 0 1 5 5 5 5 0 0 1-5 5 5 5 0 0 1-5-5 5 5 0 0 1 5-5m0 2a3 3 0 0 0-3 3 3 3 0 0 0 3 3 3 3 0 0 0 3-3 3 3 0 0 0-3-3Z" />
    </svg>
  );
}

interface CompanyCardProps {
  card: CompanyCardData;
  isSaved: boolean;
  onSave?: (card: CompanyCardData) => void;
  onDelete?: (webId: string) => void;
  onStatusChange?: (webId: string, status: PipelineStatus) => void;
  onOpenDetail?: (card: CompanyCardData) => void;
  onOpenOutreach?: (card: CompanyCardData) => void;
  onToggleFeedback?: (card: CompanyCardData, label: string) => void;
  onFindSimilar?: (card: CompanyCardData) => void;
}

const VERDICT_STYLES = {
  'Strong Fit': {
    badge: 'bg-emerald-100 text-emerald-800 border-emerald-200',
    box: 'border-emerald-200 bg-emerald-50/70',
    score: 'bg-emerald-600 text-white',
  },
  'Moderate Fit': {
    badge: 'bg-amber-100 text-amber-800 border-amber-200',
    box: 'border-amber-200 bg-amber-50/70',
    score: 'bg-amber-600 text-white',
  },
  'Low Fit': {
    badge: 'bg-slate-200 text-slate-700 border-slate-300',
    box: 'border-slate-200 bg-slate-50',
    score: 'bg-slate-600 text-white',
  },
} as const;

const PIPELINE_OPTIONS: Array<{ value: PipelineStatus; label: string }> = [
  { value: 'Discovered', label: 'Discovered' },
  { value: 'Qualified', label: 'Qualified' },
  { value: 'Contacted', label: 'Contacted' },
  { value: 'Replied', label: 'Replied' },
  { value: 'Meeting', label: 'Meeting' },
  { value: 'Customer', label: 'Customer' },
  { value: 'Lost', label: 'Lost' },
];

const FEEDBACK_CHIPS = [
  { id: 'good_lead', label: 'Good Lead' },
  { id: 'wrong_company', label: 'Wrong Fit' },
  { id: 'wrong_contact', label: 'Wrong Role' },
  { id: 'replied', label: 'Replied' },
  { id: 'converted', label: 'Converted' },
];

function EmailBadge({ source }: { source: EmailSource }) {
  if (source === 'site_public') {
    return (
      <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-semibold text-emerald-800">
        Verified Public
      </span>
    );
  }
  if (source === 'verified') {
    return (
      <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-semibold text-emerald-800">
        Verified
      </span>
    );
  }
  if (source === 'provider_enriched') {
    return (
      <span className="rounded-full bg-sky-100 px-2 py-0.5 text-[10px] font-semibold text-sky-800">
        Enriched
      </span>
    );
  }
  if (source === 'pattern_guess') {
    return (
      <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-800">
        Pattern Guess
      </span>
    );
  }
  return (
    <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-500">
      Not Found
    </span>
  );
}

function cleanCompanyForSearch(name: string): string {
  return name
    .replace(/\b(pvt\.?\s*ltd\.?|private\s+limited|limited|ltd\.?|llp|inc\.?|llc|corp\.?)\b/gi, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function getInitials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() || '')
    .join('');
}

export function CompanyCard({
  card,
  isSaved,
  onSave,
  onDelete,
  onStatusChange,
  onOpenDetail,
  onOpenOutreach,
  onToggleFeedback,
  onFindSimilar,
}: CompanyCardProps) {
  const [logoStage, setLogoStage] = useState<'primary' | 'favicon' | 'initials'>(() =>
    card.logoUrl && !card.logoUrl.includes('logo.clearbit.com') ? 'primary' : 'favicon'
  );
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [showBreakdown, setShowBreakdown] = useState(false);
  const [showFunnel, setShowFunnel] = useState(false);
  const [factsTab, setFactsTab] = useState<'facts' | 'hypotheses'>('facts');

  const logoSrc =
    logoStage === 'primary'
      ? card.logoUrl
      : logoStage === 'favicon'
        ? `https://www.google.com/s2/favicons?domain=${encodeURIComponent(card.webId)}&sz=128`
        : null;

  const verdictStyle =
    VERDICT_STYLES[card.strategyAndAlignment.alignmentVerdict] || VERDICT_STYLES['Moderate Fit'];
  const breakdown = card.strategyAndAlignment.scoreBreakdown;
  const currentStatus = normalizePipelineStatus(card.pipelineStatus);

  const copyText = async (value: string, key: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1500);
    } catch {
      // Clipboard blocked
    }
  };

  return (
    <article className="flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs transition hover:border-indigo-200 hover:shadow-md">
      <div className="space-y-4">
        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-start gap-3">
            {logoSrc ? (
              <img
                src={logoSrc}
                alt={`${card.companyName} logo`}
                onError={() =>
                  setLogoStage((prev) => (prev === 'primary' ? 'favicon' : 'initials'))
                }
                className="h-12 w-12 shrink-0 rounded-xl border border-slate-200 bg-white object-contain p-1"
              />
            ) : (
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-indigo-100 text-sm font-bold text-indigo-700">
                {getInitials(card.companyName) || <Building2 className="h-5 w-5" />}
              </div>
            )}

            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="truncate text-base font-bold text-slate-900">{card.companyName}</h3>
                <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600">
                  {card.webId}
                </span>
              </div>
              <div className="mt-0.5 flex flex-wrap items-center gap-1.5">
                <span className="text-xs font-medium text-indigo-600">
                  {card.category || card.industry}
                </span>
                {card.category && card.category !== card.industry && (
                  <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] text-slate-500">
                    {card.industry}
                  </span>
                )}
                {card.scrapeMeta?.discoverySource === 'google_maps' && (
                  <span className="rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700">
                    Local Maps
                  </span>
                )}
                {card.scrapeMeta?.searchPage && (
                  <span className="rounded bg-indigo-50 px-1.5 py-0.5 text-[10px] font-semibold text-indigo-700">
                    Page {card.scrapeMeta.searchPage}
                  </span>
                )}
              </div>

              <div className="mt-2 flex flex-wrap items-center gap-1.5">
                <a
                  href={card.websiteUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-50"
                >
                  <Globe className="h-3.5 w-3.5 text-slate-500" />
                  Site
                </a>
                {card.socialsAndContact.companyLinkedin && (
                  <a
                    href={card.socialsAndContact.companyLinkedin}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2 py-1 text-[11px] font-medium text-sky-700 hover:bg-sky-50"
                  >
                    <LinkedinIcon className="h-3.5 w-3.5" />
                    LinkedIn
                  </a>
                )}
                {card.socialsAndContact.instagramUrl && (
                  <a
                    href={card.socialsAndContact.instagramUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2 py-1 text-[11px] font-medium text-pink-700 hover:bg-pink-50"
                  >
                    <InstagramIcon className="h-3.5 w-3.5" />
                    Instagram
                  </a>
                )}
              </div>
            </div>
          </div>

          <div
            className={`flex shrink-0 flex-col items-center rounded-xl px-2.5 py-1.5 text-center ${verdictStyle.score}`}
          >
            <span className="text-sm font-bold leading-none">
              {card.strategyAndAlignment.alignmentScore}
            </span>
            <span className="mt-0.5 text-[9px] uppercase tracking-wider opacity-90">
              {card.strategyAndAlignment.priorityTier || 'Fit'}
            </span>
          </div>
        </div>

        {card.summary && <p className="text-xs leading-relaxed text-slate-600">{card.summary}</p>}

        {/* Stats */}
        <div className="grid grid-cols-2 gap-2 rounded-xl bg-slate-50 p-3 text-xs text-slate-600">
          <div className="flex items-center gap-1.5">
            <MapPin className="h-3.5 w-3.5 shrink-0 text-slate-400" />
            <span className="truncate">{card.stats.headquarters}</span>
          </div>
          <div className="flex items-center gap-1.5">
            <Users className="h-3.5 w-3.5 shrink-0 text-slate-400" />
            <span className="truncate">{card.stats.employeeCount}</span>
          </div>
          <div className="flex items-center gap-1.5">
            <Calendar className="h-3.5 w-3.5 shrink-0 text-slate-400" />
            <span className="truncate">
              {card.stats.foundedYear ? `Est. ${card.stats.foundedYear}` : 'Year unknown'}
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <TrendingUp className="h-3.5 w-3.5 shrink-0 text-slate-400" />
            <span className="truncate">{card.stats.fundingOrStage}</span>
          </div>
        </div>

        {/* Buying Signals Chips */}
        {card.buyingSignals && card.buyingSignals.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wide text-amber-700">
              <Sparkles className="h-3 w-3" />
              Signals:
            </span>
            {card.buyingSignals.slice(0, 4).map((sig, i) => (
              <span
                key={i}
                className="rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-800 ring-1 ring-amber-200/70"
              >
                {sig}
              </span>
            ))}
          </div>
        )}

        {/* Role-Aware Decision-Makers */}
        <div>
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Decision-Makers
              </h4>
              <a
                href={`https://www.linkedin.com/search/results/people/?keywords=${encodeURIComponent(
                  `${cleanCompanyForSearch(card.companyName)} Founder CEO`
                )}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 rounded-md bg-sky-50 px-1.5 py-0.5 text-[10px] font-medium text-sky-700 hover:bg-sky-100"
              >
                <LinkedinIcon className="h-2.5 w-2.5" />
                Search Leaders
              </a>
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              {card.socialsAndContact.phoneNumber && (
                <div className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-800 ring-1 ring-emerald-200/80">
                  <a
                    href={`tel:${card.socialsAndContact.phoneNumber}`}
                    className="inline-flex items-center gap-1 hover:underline"
                  >
                    <Phone className="h-3 w-3" />
                    {card.socialsAndContact.phoneNumber}
                  </a>
                  <button
                    type="button"
                    aria-label="Copy phone number"
                    onClick={() => copyText(card.socialsAndContact.phoneNumber!, 'general-phone')}
                    className="text-emerald-700 hover:text-emerald-900"
                  >
                    {copiedKey === 'general-phone' ? (
                      <Check className="h-3 w-3" />
                    ) : (
                      <Copy className="h-3 w-3" />
                    )}
                  </button>
                </div>
              )}
              {card.socialsAndContact.generalEmail && (
                <button
                  type="button"
                  onClick={() => copyText(card.socialsAndContact.generalEmail!, 'general-email')}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-600 hover:text-indigo-600"
                >
                  <Mail className="h-3 w-3" />
                  {card.socialsAndContact.generalEmail}
                  {copiedKey === 'general-email' ? (
                    <Check className="h-3 w-3 text-emerald-600" />
                  ) : (
                    <Copy className="h-3 w-3" />
                  )}
                </button>
              )}
            </div>
          </div>

          {card.founderAndLeadership.length === 0 ? (
            <p className="rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-500">
              No public decision-maker names found on website.
            </p>
          ) : (
            <div className="space-y-2">
              {card.founderAndLeadership.map((leader, idx) => {
                const fallbackLinkedin = `https://www.linkedin.com/search/results/people/?keywords=${encodeURIComponent(
                  `${leader.name} ${cleanCompanyForSearch(card.companyName)}`
                )}`;
                const linkedinHref = leader.linkedinUrl || fallbackLinkedin;
                const copyId = `leader-${idx}`;

                return (
                  <div
                    key={`${leader.name}-${idx}`}
                    className="flex flex-col gap-1.5 rounded-xl border border-slate-200/80 p-2.5 text-xs sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {leader.priorityRank === 'primary' && (
                          <span className="rounded bg-indigo-100 px-1.5 py-0.5 text-[9px] font-bold uppercase text-indigo-800">
                            Primary Buyer
                          </span>
                        )}
                        <span className="font-semibold text-slate-900">{leader.name}</span>
                        <span className="text-slate-500">· {leader.role}</span>
                      </div>
                      {leader.whySelected && (
                        <p className="mt-0.5 text-[11px] text-slate-500">{leader.whySelected}</p>
                      )}
                      <div className="mt-1 flex flex-wrap items-center gap-1.5">
                        {leader.email ? (
                          <button
                            type="button"
                            onClick={() => copyText(leader.email!, copyId)}
                            className="inline-flex items-center gap-1 font-mono text-[11px] text-slate-700 hover:text-indigo-600"
                          >
                            {leader.email}
                            {copiedKey === copyId ? (
                              <Check className="h-3 w-3 text-emerald-600" />
                            ) : (
                              <Copy className="h-3 w-3 text-slate-400" />
                            )}
                          </button>
                        ) : (
                          <span className="text-[11px] text-slate-400">No email listed</span>
                        )}
                        <EmailBadge source={leader.emailSource} />
                        {leader.phone && (
                          <button
                            type="button"
                            onClick={() => copyText(leader.phone!, `${copyId}-phone`)}
                            className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 font-mono text-[10px] font-semibold text-emerald-800 ring-1 ring-emerald-200/70 hover:bg-emerald-100"
                          >
                            <Phone className="h-2.5 w-2.5" />
                            {leader.phone}
                            {copiedKey === `${copyId}-phone` ? (
                              <Check className="h-2.5 w-2.5" />
                            ) : (
                              <Copy className="h-2.5 w-2.5 opacity-60" />
                            )}
                          </button>
                        )}
                      </div>
                    </div>

                    <a
                      href={linkedinHref}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex shrink-0 items-center gap-1 self-start rounded-lg border border-sky-200 bg-sky-50 px-2.5 py-1 text-[11px] font-medium text-sky-700 hover:bg-sky-100 sm:self-center"
                    >
                      <LinkedinIcon className="h-3 w-3" />
                      {leader.linkedinUrl ? 'Profile' : 'Find on LinkedIn'}
                      <ExternalLink className="h-2.5 w-2.5" />
                    </a>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Observed Facts vs AI Hypotheses */}
        <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3">
          <div className="flex items-center justify-between gap-2">
            <div className="inline-flex rounded-lg bg-slate-200/70 p-0.5 text-[11px] font-semibold">
              <button
                type="button"
                onClick={() => setFactsTab('facts')}
                className={`rounded-md px-2.5 py-1 transition ${
                  factsTab === 'facts' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600'
                }`}
              >
                {`Observed Facts (${card.observedFacts?.length || card.strategyAndAlignment.currentIdeasAndFocus.length})`}
              </button>
              <button
                type="button"
                onClick={() => setFactsTab('hypotheses')}
                className={`rounded-md px-2.5 py-1 transition ${
                  factsTab === 'hypotheses'
                    ? 'bg-white text-slate-900 shadow-2xs'
                    : 'text-slate-600'
                }`}
              >
                {`AI Hypotheses (${card.inferredNeedsAndHypotheses?.length || card.strategyAndAlignment.likelyRequirements.length})`}
              </button>
            </div>
          </div>

          {factsTab === 'facts' ? (
            <ul className="mt-2.5 space-y-1.5 text-xs text-slate-700">
              {card.observedFacts && card.observedFacts.length > 0 ? (
                card.observedFacts.slice(0, 4).map((f, i) => (
                  <li key={i} className="flex items-start gap-1.5">
                    <span className="mt-1 shrink-0 rounded bg-emerald-100 px-1 py-0.2 text-[9px] font-semibold uppercase text-emerald-800">
                      {f.category}
                    </span>
                    <div className="min-w-0">
                      <span>{f.fact}</span>{' '}
                      <a
                        href={f.sourceUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-0.5 text-[10px] font-medium text-indigo-600 hover:underline"
                      >
                        Source ({f.observedAt})
                        <ExternalLink className="h-2.5 w-2.5" />
                      </a>
                    </div>
                  </li>
                ))
              ) : (
                card.strategyAndAlignment.currentIdeasAndFocus.slice(0, 3).map((item, i) => (
                  <li key={i} className="flex gap-1.5">
                    <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-indigo-500" />
                    <span>{item}</span>
                  </li>
                ))
              )}
            </ul>
          ) : (
            <ul className="mt-2.5 space-y-1 text-xs text-slate-700">
              {(card.inferredNeedsAndHypotheses && card.inferredNeedsAndHypotheses.length > 0
                ? card.inferredNeedsAndHypotheses
                : card.strategyAndAlignment.likelyRequirements
              )
                .slice(0, 4)
                .map((item, i) => (
                  <li key={i} className="flex gap-1.5">
                    <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-amber-500" />
                    <span>{item}</span>
                  </li>
                ))}
            </ul>
          )}
        </div>

        {/* 7-Factor Alignment Box */}
        <div className={`rounded-xl border p-3.5 ${verdictStyle.box}`}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span
              className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${verdictStyle.badge}`}
            >
              {card.strategyAndAlignment.alignmentVerdict} ({card.strategyAndAlignment.alignmentScore}/100)
            </span>

            <div className="flex items-center gap-1.5">
              {breakdown && (
                <button
                  type="button"
                  onClick={() => setShowBreakdown((prev) => !prev)}
                  className="inline-flex items-center gap-1 rounded-lg bg-white/80 px-2 py-1 text-[11px] font-medium text-slate-700 ring-1 ring-slate-200 hover:bg-white"
                >
                  <BarChart3 className="h-3 w-3 text-indigo-600" />
                  7-Factor
                  {showBreakdown ? (
                    <ChevronUp className="h-3 w-3" />
                  ) : (
                    <ChevronDown className="h-3 w-3" />
                  )}
                </button>
              )}
              {onOpenOutreach && (
                <button
                  type="button"
                  onClick={() => onOpenOutreach(card)}
                  className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-indigo-700"
                >
                  <Send className="h-3 w-3" />
                  Outreach Studio
                </button>
              )}
            </div>
          </div>

          {showBreakdown && breakdown && (
            <div className="mt-2.5 grid grid-cols-2 gap-1.5 rounded-lg bg-white/90 p-2.5 text-[11px] text-slate-700 sm:grid-cols-4">
              <ScorePill label="Industry" val={breakdown.industryMatch} max={20} />
              <ScorePill label="Size" val={breakdown.companySizeFit} max={10} />
              <ScorePill label="Problem" val={breakdown.evidenceOfProblem} max={25} />
              <ScorePill label="Buyer" val={breakdown.decisionMakerMatch} max={15} />
              <ScorePill label="Contact" val={breakdown.contactDataQuality} max={10} />
              <ScorePill label="Signal" val={breakdown.recentBuyingSignal} max={15} />
              <ScorePill label="Online" val={breakdown.onlineRelevance} max={5} />
            </div>
          )}

          {card.strategyAndAlignment.whyWeAlign.length > 0 && (
            <p className="mt-2 text-xs text-slate-700">
              <strong className="text-slate-900">Why it matches: </strong>
              {card.strategyAndAlignment.whyWeAlign.join(' · ')}
            </p>
          )}
          {card.strategyAndAlignment.potentialBlockers.length > 0 && (
            <p className="mt-1 text-xs text-slate-600">
              <strong className="text-slate-800">Blockers: </strong>
              {card.strategyAndAlignment.potentialBlockers.join(' · ')}
            </p>
          )}
        </div>

        {/* 7-Step Sales & Marketing Funnel Strategy */}
        {card.strategyAndAlignment.salesFunnel && card.strategyAndAlignment.salesFunnel.length > 0 && (
          <div className="rounded-xl border border-indigo-200/90 bg-indigo-50/40 p-3">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-950">
                <ListChecks className="h-3.5 w-3.5 text-indigo-600" />
                7-Step Sales &amp; Marketing Funnel ({card.strategyAndAlignment.salesFunnel.length})
              </span>
              <button
                type="button"
                onClick={() => setShowFunnel((prev) => !prev)}
                className="inline-flex items-center gap-1 rounded-lg bg-white px-2.5 py-1 text-[11px] font-semibold text-indigo-700 ring-1 ring-indigo-200 hover:bg-indigo-50"
              >
                {showFunnel ? 'Hide Funnel' : 'View 7 Steps'}
                {showFunnel ? (
                  <ChevronUp className="h-3 w-3" />
                ) : (
                  <ChevronDown className="h-3 w-3" />
                )}
              </button>
            </div>

            {showFunnel ? (
              <ol className="mt-2.5 space-y-2">
                {card.strategyAndAlignment.salesFunnel.map((step) => (
                  <li
                    key={step.stepNumber}
                    className="rounded-lg border border-indigo-100 bg-white p-2.5 text-xs"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-1.5">
                      <span className="font-bold text-slate-900">
                        {step.stepNumber}. {step.stageName}
                      </span>
                      <div className="flex flex-wrap items-center gap-1 text-[10px] font-medium">
                        <span className="rounded bg-indigo-50 px-1.5 py-0.5 text-indigo-700">
                          {step.channel}
                        </span>
                        <span className="rounded bg-emerald-50 px-1.5 py-0.5 text-emerald-800">
                          {step.targetRole}
                        </span>
                      </div>
                    </div>
                    {step.goal && (
                      <p className="mt-1 text-[11px] font-medium text-slate-600">
                        Goal: {step.goal}
                      </p>
                    )}
                    <p className="mt-0.5 text-[11px] leading-relaxed text-slate-700">
                      {step.actionPlan}
                    </p>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="mt-1.5 text-[11px] text-slate-600">
                <strong className="text-slate-800">Step 1:</strong>{' '}
                {card.strategyAndAlignment.salesFunnel[0].stageName} —{' '}
                {card.strategyAndAlignment.salesFunnel[0].actionPlan}
              </p>
            )}
          </div>
        )}

        {/* Quality Feedback Learning Loop */}
        {onToggleFeedback && (
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
              Feedback:
            </span>
            {FEEDBACK_CHIPS.map((chip) => {
              const active = (card.feedbackLabels || []).includes(chip.id);
              return (
                <button
                  key={chip.id}
                  type="button"
                  onClick={() => onToggleFeedback(card, chip.id)}
                  className={`rounded-full px-2 py-0.5 text-[10px] font-medium transition ${
                    active
                      ? 'bg-indigo-600 text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {chip.label}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Card Actions */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
        <div className="flex flex-wrap items-center gap-2">
          {card.scrapeMeta && (
            <span className="rounded-md bg-slate-100 px-2 py-1 text-[10px] font-medium text-slate-500">
              {`${card.scrapeMeta.pagesFetched} ${card.scrapeMeta.pagesFetched === 1 ? 'page' : 'pages'} · ${card.scrapeMeta.emailsFound} ${card.scrapeMeta.emailsFound === 1 ? 'email' : 'emails'} · ${
                card.scrapeMeta.fromCache
                  ? 'cached'
                  : `${(card.scrapeMeta.durationMs / 1000).toFixed(1)}s`
              }`}
            </span>
          )}
          {onSave && (
            <button
              type="button"
              onClick={() => onSave(card)}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                isSaved
                  ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200'
                  : 'bg-indigo-600 text-white hover:bg-indigo-700'
              }`}
            >
              {isSaved ? (
                <>
                  <BookmarkCheck className="h-3.5 w-3.5" />
                  Saved
                </>
              ) : (
                <>
                  <Bookmark className="h-3.5 w-3.5" />
                  Save Card
                </>
              )}
            </button>
          )}

          {isSaved && onStatusChange && (
            <select
              value={currentStatus}
              onChange={(e) => onStatusChange(card.webId, e.target.value as PipelineStatus)}
              aria-label="Pipeline stage"
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 focus:border-indigo-500 focus:outline-none"
            >
              {PIPELINE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          {onFindSimilar && (
            <button
              type="button"
              onClick={() => onFindSimilar(card)}
              title="Discover 5+ similar companies"
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <Compass className="h-3.5 w-3.5 text-indigo-600" />
              Find Similar
            </button>
          )}
          {isSaved && onOpenDetail && (
            <button
              type="button"
              onClick={() => onOpenDetail(card)}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <FileText className="h-3.5 w-3.5" />
              {card.notes ? 'Notes' : 'Note'}
            </button>
          )}
          {isSaved && onDelete && (
            <button
              type="button"
              onClick={() => onDelete(card.webId)}
              aria-label="Delete saved card"
              title="Remove from saved workspace"
              className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>
    </article>
  );
}

function ScorePill({ label, val, max }: { label: string; val: number; max: number }) {
  return (
    <div className="flex items-center justify-between rounded bg-slate-50 px-2 py-1">
      <span className="text-slate-500">{label}</span>
      <span className="font-semibold text-slate-900">
        {val}/{max}
      </span>
    </div>
  );
}
