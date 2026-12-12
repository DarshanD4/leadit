import {
  Activity,
  Building2,
  Compass,
  Globe2,
  History,
  Loader2,
  MapPin,
  Search,
  Sparkles,
  Zap,
} from 'lucide-react';
import { FormEvent } from 'react';
import { CampaignRecord, OfferProfile, ScrapeProgressSummary } from '../lib/types';

export type SearchMode = 'company' | 'industry';

interface DualSearchHeroProps {
  mode: SearchMode;
  query: string;
  city: string;
  country: string;
  strictCity: boolean;
  loading: boolean;
  scrapeSummary: ScrapeProgressSummary | null;
  offerProfile: OfferProfile | null;
  campaigns: CampaignRecord[];
  error: string | null;
  onModeChange: (mode: SearchMode) => void;
  onQueryChange: (q: string) => void;
  onCityChange: (city: string) => void;
  onCountryChange: (country: string) => void;
  onStrictCityChange: (strict: boolean) => void;
  onSubmit: () => void;
  onRunCampaign: (campaign: CampaignRecord) => void;
  onFillSampleOffer: () => Promise<void>;
  onOpenOfferModal: () => void;
}

export function DualSearchHero({
  mode,
  query,
  city,
  country,
  strictCity,
  loading,
  scrapeSummary,
  offerProfile,
  campaigns,
  error,
  onModeChange,
  onQueryChange,
  onCityChange,
  onCountryChange,
  onStrictCityChange,
  onSubmit,
  onRunCampaign,
  onFillSampleOffer,
  onOpenOfferModal,
}: DualSearchHeroProps) {
  const handleFormSubmit = (e: FormEvent) => {
    e.preventDefault();
    onSubmit();
  };

  return (
    <section className="rounded-2xl border border-slate-200/90 bg-gradient-to-b from-indigo-50/50 via-white to-white p-5 shadow-sm sm:p-8">
      <div className="mx-auto max-w-4xl text-center">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
          Don&apos;t just find leads. Find opportunities.
        </h1>
        <p className="mx-auto mt-2 max-w-2xl text-sm text-slate-600 sm:text-base">
          Filter by city and country, inspect live websites &amp; buying signals, prioritize
          role-matched decision-makers, and generate evidence-backed outreach.
        </p>

        {!offerProfile ? (
          <div className="mt-5 flex flex-col items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-left sm:flex-row">
            <div className="text-xs text-amber-900 sm:text-sm">
              <strong>Step 1:</strong> Describe your business or load our sample ICP so Leadit can
              score 7-factor opportunities and prioritize the right buyer roles.
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <button
                type="button"
                onClick={onFillSampleOffer}
                className="inline-flex items-center gap-1.5 rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-amber-700"
              >
                <Sparkles className="h-3.5 w-3.5" />
                Load Sample ICP
              </button>
              <button
                type="button"
                onClick={onOpenOfferModal}
                className="rounded-lg border border-amber-300 bg-white px-3 py-1.5 text-xs font-medium text-amber-900 hover:bg-amber-100"
              >
                Build My ICP
              </button>
            </div>
          </div>
        ) : (
          offerProfile.targetBuyerRoles &&
          offerProfile.targetBuyerRoles.length > 0 && (
            <div className="mt-4 flex flex-wrap items-center justify-center gap-1.5 text-[11px] text-slate-500">
              <span className="font-medium text-slate-700">Target Buyers:</span>
              {offerProfile.targetBuyerRoles.slice(0, 4).map((role) => (
                <span
                  key={role}
                  className="rounded-full bg-indigo-50 px-2.5 py-0.5 font-medium text-indigo-700"
                >
                  {role}
                </span>
              ))}
            </div>
          )
        )}

        <div className="mt-5 inline-flex max-w-full rounded-xl border border-slate-200 bg-slate-100 p-1">
          <button
            type="button"
            onClick={() => onModeChange('company')}
            className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-2 text-xs font-medium transition sm:gap-2 sm:px-4 sm:text-sm ${
              mode === 'company'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Building2 className="h-4 w-4 shrink-0 text-indigo-600" />
            Single Company
          </button>
          <button
            type="button"
            onClick={() => onModeChange('industry')}
            className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-2 text-xs font-medium transition sm:gap-2 sm:px-4 sm:text-sm ${
              mode === 'industry'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Compass className="h-4 w-4 shrink-0 text-indigo-600" />
            Industry / ICP Surf
          </button>
        </div>

        <form onSubmit={handleFormSubmit} className="mt-4 space-y-2.5">
          <div className="grid gap-2.5 sm:grid-cols-12">
            <div className="relative sm:col-span-6">
              <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={query}
                onChange={(e) => onQueryChange(e.target.value)}
                disabled={loading}
                placeholder={
                  mode === 'company'
                    ? 'Company name or domain...'
                    : 'Industry or niche (e.g., D2C coffee)...'
                }
                className="w-full rounded-xl border border-slate-300 bg-white py-3 pr-3 pl-10 text-sm text-slate-900 shadow-2xs placeholder:text-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none disabled:bg-slate-50"
              />
            </div>

            <div className="relative sm:col-span-2">
              <MapPin className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={city}
                onChange={(e) => onCityChange(e.target.value)}
                disabled={loading}
                placeholder="City"
                aria-label="City"
                className="w-full rounded-xl border border-slate-300 bg-white py-3 pr-2 pl-9 text-sm text-slate-900 shadow-2xs placeholder:text-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none disabled:bg-slate-50"
              />
            </div>

            <div className="relative sm:col-span-2">
              <Globe2 className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={country}
                onChange={(e) => onCountryChange(e.target.value)}
                disabled={loading}
                placeholder="Country"
                aria-label="Country"
                className="w-full rounded-xl border border-slate-300 bg-white py-3 pr-2 pl-9 text-sm text-slate-900 shadow-2xs placeholder:text-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none disabled:bg-slate-50"
              />
            </div>

            <button
              type="submit"
              disabled={loading || !query.trim()}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60 sm:col-span-2"
            >
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Running
                </>
              ) : mode === 'company' ? (
                'Analyze'
              ) : (
                'Find Opps'
              )}
            </button>
          </div>

          {city.trim() && (
            <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-[11px] text-slate-600">
              <label className="inline-flex cursor-pointer items-center gap-2 font-medium">
                <input
                  type="checkbox"
                  checked={strictCity}
                  onChange={(e) => onStrictCityChange(e.target.checked)}
                  className="h-3.5 w-3.5 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                />
                <span>
                  Strict city-only lock: keep search within{' '}
                  <strong className="text-slate-900">{city.trim()}</strong> alone
                </span>
              </label>
              <span className="text-slate-400">
                Filters out companies based in other cities
              </span>
            </div>
          )}
        </form>

        {/* Recent Campaigns Quick Rerun */}
        {campaigns.length > 0 && !loading && (
          <div className="mt-3 flex flex-wrap items-center justify-center gap-1.5 text-[11px]">
            <span className="inline-flex items-center gap-1 text-slate-400">
              <History className="h-3 w-3" />
              Recent:
            </span>
            {campaigns.slice(0, 4).map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => onRunCampaign(c)}
                className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-slate-600 transition hover:border-indigo-200 hover:bg-indigo-50 hover:text-indigo-700"
              >
                {c.query}
                {c.locationLabel ? ` · ${c.locationLabel}` : ''}
              </button>
            ))}
          </div>
        )}

        {/* Live Web Scraper Telemetry & Count Strip */}
        {scrapeSummary && (
          <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-left">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-medium text-slate-800">
                {loading ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-indigo-600" />
                ) : (
                  <Activity className="h-3.5 w-3.5 text-emerald-600" />
                )}
                <span>{scrapeSummary.activeLabel || 'Scraping public websites...'}</span>
              </div>
              <span className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-0.5 text-[11px] font-semibold text-slate-600 ring-1 ring-slate-200">
                <Zap className="h-3 w-3 text-amber-500" />
                {(scrapeSummary.elapsedMs / 1000).toFixed(1)}s
                {scrapeSummary.cacheHits > 0 ? ` · ${scrapeSummary.cacheHits} cached` : ''}
              </span>
            </div>

            <div className="mt-2.5 grid grid-cols-4 gap-2 text-center sm:grid-cols-7">
              <StatChip label="Domains" value={scrapeSummary.domainsFound} />
              <StatChip label="Sites Scraped" value={scrapeSummary.sitesScraped} />
              <StatChip label="Pages Read" value={scrapeSummary.pagesScraped} />
              <StatChip label="Emails Found" value={scrapeSummary.emailsFound} />
              <StatChip label="Phones Found" value={scrapeSummary.phonesFound || 0} />
              <StatChip label="Social Links" value={scrapeSummary.socialsFound} />
              <StatChip label="Cards Ready" value={scrapeSummary.cardsReady} highlight />
            </div>
          </div>
        )}

        {error && (
          <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-left text-sm text-rose-700">
            {error}
          </div>
        )}
      </div>
    </section>
  );
}

function StatChip({
  label,
  value,
  highlight = false,
}: {
  label: string;
  value: number;
  highlight?: boolean;
}) {
  return (
    <div
      className={`rounded-lg px-2 py-1.5 ${
        highlight ? 'bg-indigo-50 ring-1 ring-indigo-200' : 'bg-white ring-1 ring-slate-200/80'
      }`}
    >
      <div
        className={`text-sm font-bold leading-tight ${
          highlight ? 'text-indigo-700' : 'text-slate-900'
        }`}
      >
        {value}
      </div>
      <div className="text-[10px] font-medium text-slate-500">{label}</div>
    </div>
  );
}
