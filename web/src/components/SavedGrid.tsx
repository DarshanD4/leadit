import { Download, FileSpreadsheet, Search } from 'lucide-react';
import { useMemo, useState } from 'react';
import { normalizePipelineStatus } from '../hooks/useSavedCards';
import { exportCardsToCsv } from '../lib/csv';
import { AlignmentVerdict, CompanyCardData, PipelineStatus } from '../lib/types';
import { CompanyCard } from './CompanyCard';
import { EmptyState } from './EmptyState';

interface SavedGridProps {
  cards: CompanyCardData[];
  loading: boolean;
  onStatusChange: (webId: string, status: PipelineStatus) => Promise<void>;
  onDelete: (webId: string) => Promise<void>;
  onOpenDetail: (card: CompanyCardData) => void;
  onOpenOutreach: (card: CompanyCardData) => void;
  onToggleFeedback: (card: CompanyCardData, label: string) => void;
  onFindSimilar: (card: CompanyCardData) => void;
  onOpenSheets: () => void;
}

type SortKey = 'newest' | 'score_desc' | 'name_asc';

export function SavedGrid({
  cards,
  loading,
  onStatusChange,
  onDelete,
  onOpenDetail,
  onOpenOutreach,
  onToggleFeedback,
  onFindSimilar,
  onOpenSheets,
}: SavedGridProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [verdictFilter, setVerdictFilter] = useState<'all' | AlignmentVerdict>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | PipelineStatus>('all');
  const [industryFilter, setIndustryFilter] = useState<string>('all');
  const [sortBy, setSortBy] = useState<SortKey>('score_desc');

  const indexedCards = useMemo(
    () =>
      cards.map((card) => ({
        card,
        searchBlob: [
          card.companyName,
          card.webId,
          card.category || '',
          card.industry,
          card.stats.headquarters,
          card.summary,
          ...(card.buyingSignals || []),
          ...card.founderAndLeadership.map((f) => `${f.name} ${f.role}`),
        ]
          .join(' ')
          .toLowerCase(),
      })),
    [cards]
  );

  const industries = useMemo(() => {
    const unique = Array.from(new Set(cards.map((c) => c.industry).filter(Boolean)));
    return unique.sort((a, b) => a.localeCompare(b));
  }, [cards]);

  const verdictCounts = useMemo(() => {
    const counts = { strong: 0, moderate: 0, low: 0 };
    for (const c of cards) {
      if (c.strategyAndAlignment.alignmentVerdict === 'Strong Fit') counts.strong += 1;
      else if (c.strategyAndAlignment.alignmentVerdict === 'Moderate Fit') counts.moderate += 1;
      else counts.low += 1;
    }
    return counts;
  }, [cards]);

  const filteredCards = useMemo(() => {
    const tokens = searchTerm.trim().toLowerCase().split(/\s+/).filter(Boolean);
    const matches = indexedCards
      .filter(({ card, searchBlob }) => {
        if (verdictFilter !== 'all' && card.strategyAndAlignment.alignmentVerdict !== verdictFilter) {
          return false;
        }
        if (statusFilter !== 'all' && normalizePipelineStatus(card.pipelineStatus) !== statusFilter) {
          return false;
        }
        if (industryFilter !== 'all' && card.industry !== industryFilter) {
          return false;
        }
        for (const token of tokens) {
          if (!searchBlob.includes(token)) return false;
        }
        return true;
      })
      .map((entry) => entry.card);

    if (sortBy === 'score_desc') {
      return [...matches].sort(
        (a, b) => b.strategyAndAlignment.alignmentScore - a.strategyAndAlignment.alignmentScore
      );
    }
    if (sortBy === 'name_asc') {
      return [...matches].sort((a, b) => a.companyName.localeCompare(b.companyName));
    }
    return matches;
  }, [indexedCards, searchTerm, verdictFilter, statusFilter, industryFilter, sortBy]);

  return (
    <section className="space-y-4">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-lg font-bold text-slate-900">
              How They All Stand{' '}
              <span className="ml-1 rounded-full bg-slate-200 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
                {cards.length}
              </span>
            </h2>
            {cards.length > 0 && (
              <div className="flex items-center gap-1.5 text-[11px] font-medium">
                <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-emerald-800">
                  {verdictCounts.strong} High
                </span>
                <span className="rounded-full bg-amber-100 px-2 py-0.5 text-amber-800">
                  {verdictCounts.moderate} Medium
                </span>
                <span className="rounded-full bg-slate-200 px-2 py-0.5 text-slate-700">
                  {verdictCounts.low} Low
                </span>
              </div>
            )}
          </div>
          <p className="mt-0.5 text-xs text-slate-500">
            Indexed opportunity pipeline in Firestore. Compare 7-factor scores, stages, and signals.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start">
          <button
            type="button"
            onClick={onOpenSheets}
            className="inline-flex items-center gap-2 rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-2 text-xs font-semibold text-emerald-800 shadow-2xs transition hover:bg-emerald-100"
          >
            <FileSpreadsheet className="h-4 w-4" />
            Google Sheets
          </button>

          <button
            type="button"
            disabled={filteredCards.length === 0}
            onClick={() => exportCardsToCsv(filteredCards)}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 shadow-2xs transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Download className="h-4 w-4" />
            Export CSV ({filteredCards.length})
          </button>
        </div>
      </div>

      {/* Filters */}
      {cards.length > 0 && (
        <div className="grid gap-2.5 rounded-2xl border border-slate-200 bg-white p-3 sm:grid-cols-2 lg:grid-cols-5">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search leads, signals, roles..."
              className="w-full rounded-xl border border-slate-200 py-2 pr-3 pl-9 text-xs text-slate-900 focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <select
            value={verdictFilter}
            onChange={(e) => setVerdictFilter(e.target.value as 'all' | AlignmentVerdict)}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 focus:border-indigo-500 focus:outline-none"
          >
            <option value="all">All Priority Tiers</option>
            <option value="Strong Fit">High Priority (Strong Fit)</option>
            <option value="Moderate Fit">Medium Priority (Moderate Fit)</option>
            <option value="Low Fit">Low Priority (Low Fit)</option>
          </select>

          <select
            value={industryFilter}
            onChange={(e) => setIndustryFilter(e.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 focus:border-indigo-500 focus:outline-none"
          >
            <option value="all">All Industries</option>
            {industries.map((ind) => (
              <option key={ind} value={ind}>
                {ind}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'all' | PipelineStatus)}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 focus:border-indigo-500 focus:outline-none"
          >
            <option value="all">All Pipeline Stages</option>
            <option value="Discovered">Discovered</option>
            <option value="Qualified">Qualified</option>
            <option value="Contacted">Contacted</option>
            <option value="Replied">Replied</option>
            <option value="Meeting">Meeting</option>
            <option value="Customer">Customer</option>
            <option value="Lost">Lost</option>
          </select>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SortKey)}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 focus:border-indigo-500 focus:outline-none"
          >
            <option value="score_desc">Sort: Highest Opportunity</option>
            <option value="newest">Sort: Recently Updated</option>
            <option value="name_asc">Sort: Name (A–Z)</option>
          </select>
        </div>
      )}

      {loading ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-xs text-slate-500">
          Loading saved workspace...
        </div>
      ) : cards.length === 0 ? (
        <EmptyState
          title="No saved opportunities yet"
          description="Search a single company (auto-saved) or surf an industry niche and click Save Card to build your pipeline."
        />
      ) : filteredCards.length === 0 ? (
        <EmptyState
          title="No opportunities match these filters"
          description="Try clearing your search text or changing the priority/stage filters."
        />
      ) : (
        <div
          className={
            filteredCards.length === 1
              ? 'mx-auto grid max-w-3xl grid-cols-1 gap-5'
              : 'grid gap-5 lg:grid-cols-2'
          }
        >
          {filteredCards.map((card) => (
            <CompanyCard
              key={card.webId}
              card={card}
              isSaved
              onStatusChange={onStatusChange}
              onDelete={onDelete}
              onOpenDetail={onOpenDetail}
              onOpenOutreach={onOpenOutreach}
              onToggleFeedback={onToggleFeedback}
              onFindSimilar={onFindSimilar}
            />
          ))}
        </div>
      )}
    </section>
  );
}
