import { BookmarkPlus, CheckCheck, FileSpreadsheet } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { CardDetailModal } from '../components/CardDetailModal';
import { CompanyCard } from '../components/CompanyCard';
import { DualSearchHero, SearchMode } from '../components/DualSearchHero';
import { GoogleSheetsModal } from '../components/GoogleSheetsModal';
import { Navbar } from '../components/Navbar';
import { OfferModal } from '../components/OfferModal';
import { OutreachDrawer } from '../components/OutreachDrawer';
import { SavedGrid } from '../components/SavedGrid';
import { useAuth } from '../hooks/useAuth';
import { useCampaigns } from '../hooks/useCampaigns';
import { useDailyQuota } from '../hooks/useDailyQuota';
import { useOfferProfile } from '../hooks/useOfferProfile';
import { useSavedCards } from '../hooks/useSavedCards';
import { readStoredSenderIdentity } from '../hooks/useSenderIdentity';
import { analyzeSingleCompany, discoverIndustry } from '../lib/api';
import { CampaignRecord, CompanyCardData, ScrapeProgressSummary } from '../lib/types';

export function Workspace() {
  const { user, logout } = useAuth();
  const { offerProfile, saveOfferProfile, appendFeedbackPreference, fillSampleOffer } =
    useOfferProfile(user?.uid);
  const {
    savedCards,
    loading: savedLoading,
    saveCard,
    saveCardsBatch,
    updateCardStatus,
    updateCardNotes,
    updateCardOutreach,
    toggleCardFeedback,
    deleteCard,
  } = useSavedCards(user?.uid);
  const { dailyCount, dailyLimit, checkAndIncrementQuota } = useDailyQuota(user?.uid);
  const { campaigns, logCampaign } = useCampaigns(user?.uid);

  const [mode, setMode] = useState<SearchMode>('company');
  const [query, setQuery] = useState('');
  const [city, setCity] = useState('');
  const [country, setCountry] = useState('');
  const [strictCity, setStrictCity] = useState(true);
  const [searching, setSearching] = useState(false);
  const [scrapeSummary, setScrapeSummary] = useState<ScrapeProgressSummary | null>(null);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [liveResults, setLiveResults] = useState<CompanyCardData[]>([]);
  const [offerModalOpen, setOfferModalOpen] = useState(false);
  const [sheetsModalOpen, setSheetsModalOpen] = useState(false);
  const [detailCard, setDetailCard] = useState<CompanyCardData | null>(null);
  const [outreachCard, setOutreachCard] = useState<CompanyCardData | null>(null);

  const savedWebIds = useMemo(
    () => new Set(savedCards.map((c) => c.webId)),
    [savedCards]
  );

  const runSearch = async (
    overrideMode?: SearchMode,
    overrideQuery?: string,
    overrideCity?: string,
    overrideCountry?: string
  ) => {
    const activeMode = overrideMode ?? mode;
    const activeQuery = (overrideQuery ?? query).trim();
    const activeCity = (overrideCity ?? city).trim();
    const activeCountry = (overrideCountry ?? country).trim();

    if (!user || !activeQuery) return;

    if (!offerProfile) {
      setSearchError('Please build your ICP / Offer Profile first (or click "Load Sample ICP").');
      setOfferModalOpen(true);
      return;
    }

    setSearching(true);
    setSearchError(null);
    setLiveResults([]);
    setScrapeSummary({
      stage: 'discovering',
      domainsFound: 0,
      sitesScraped: 0,
      pagesScraped: 0,
      emailsFound: 0,
      phonesFound: 0,
      socialsFound: 0,
      cardsReady: 0,
      cacheHits: 0,
      elapsedMs: 0,
      activeLabel: 'Starting opportunity discovery & web scraper...',
    });

    const location = {
      city: activeCity || undefined,
      country: activeCountry || undefined,
      strictCity: activeCity ? strictCity : undefined,
    };
    const locationLabel = [activeCity, activeCountry].filter(Boolean).join(', ');

    try {
      await checkAndIncrementQuota();
      const idToken = await user.getIdToken();

      if (activeMode === 'company') {
        const sender = readStoredSenderIdentity(user);
        const card = await analyzeSingleCompany(
          activeQuery,
          location,
          offerProfile,
          idToken,
          {
            onProgress: (summary) => {
              setScrapeSummary(summary);
              if (summary.stage === 'done') setSearching(false);
            },
            onCard: (c) => setLiveResults([c]),
          },
          sender
        );
        setLiveResults([card]);
        await saveCard(card);
        await logCampaign({
          mode: 'single',
          query: activeQuery,
          locationLabel,
          discoveredCount: 1,
        });
      } else {
        const streamedCards = await discoverIndustry(
          activeQuery,
          location,
          offerProfile,
          idToken,
          {
            onProgress: (summary) => {
              setScrapeSummary(summary);
              if (summary.stage === 'done') setSearching(false);
            },
            onCard: (card) => {
              setLiveResults((prev) => {
                if (prev.some((existing) => existing.webId === card.webId)) {
                  return prev;
                }
                return [...prev, card];
              });
            },
          }
        );
        if (streamedCards.length > 0) {
          setLiveResults(streamedCards);
        }
        await logCampaign({
          mode: 'industry',
          query: activeQuery,
          locationLabel,
          discoveredCount: streamedCards.length,
        });
      }
    } catch (err) {
      setSearchError(err instanceof Error ? err.message : 'Lookup failed');
    } finally {
      setSearching(false);
    }
  };

  const handleRunCampaign = (c: CampaignRecord) => {
    const mappedMode: SearchMode = c.mode === 'single' ? 'company' : 'industry';
    const parts = (c.locationLabel || '').split(',').map((s) => s.trim());
    const nextCity = parts[0] || '';
    const nextCountry = parts[1] || '';
    setMode(mappedMode);
    setQuery(c.query);
    setCity(nextCity);
    setCountry(nextCountry);
    void runSearch(mappedMode, c.query, nextCity, nextCountry);
  };

  const handleFindSimilar = (card: CompanyCardData) => {
    const similarQuery = card.category || card.industry;
    const hqParts = (card.stats.headquarters || '')
      .split(',')
      .map((s) => s.trim())
      .filter((s) => s && s.toLowerCase() !== 'unknown');
    const nextCity = hqParts[0] || '';
    const nextCountry = hqParts[hqParts.length - 1] || '';
    setMode('industry');
    setQuery(similarQuery);
    setCity(nextCity === nextCountry ? '' : nextCity);
    setCountry(nextCountry);
    void runSearch('industry', similarQuery, nextCity === nextCountry ? '' : nextCity, nextCountry);
  };

  const handleToggleFeedback = async (card: CompanyCardData, label: string) => {
    await toggleCardFeedback(card.webId, label);
    const descriptor =
      label === 'good_lead' || label === 'replied' || label === 'converted'
        ? `Prefer: ${card.category || card.industry} (${card.companyName})`
        : `Avoid: ${label} on ${card.category || card.industry} (${card.companyName})`;
    await appendFeedbackPreference(descriptor);
  };

  const handleSaveAllLive = async () => {
    if (liveResults.length === 0) return;
    await saveCardsBatch(liveResults);
  };

  const allLiveSaved =
    liveResults.length > 0 && liveResults.every((c) => savedWebIds.has(c.webId));

  return (
    <div className="flex min-h-screen flex-col overflow-x-hidden bg-slate-50">
      <Navbar
        userEmail={user?.email ?? null}
        displayName={user?.displayName ?? null}
        offerProfile={offerProfile}
        dailyCount={dailyCount}
        dailyLimit={dailyLimit}
        onOpenOfferModal={() => setOfferModalOpen(true)}
        onLogout={logout}
      />

      <main className="mx-auto w-full max-w-7xl flex-1 space-y-8 px-4 py-8 sm:px-6">
        <DualSearchHero
          mode={mode}
          query={query}
          city={city}
          country={country}
          strictCity={strictCity}
          loading={searching}
          scrapeSummary={scrapeSummary}
          offerProfile={offerProfile}
          campaigns={campaigns}
          error={searchError}
          onModeChange={(nextMode) => {
            setMode(nextMode);
            setSearchError(null);
          }}
          onQueryChange={setQuery}
          onCityChange={setCity}
          onCountryChange={setCountry}
          onStrictCityChange={setStrictCity}
          onSubmit={() => void runSearch()}
          onRunCampaign={handleRunCampaign}
          onFillSampleOffer={fillSampleOffer}
          onOpenOfferModal={() => setOfferModalOpen(true)}
        />

        {/* Live Discovery Results */}
        {liveResults.length > 0 && (
          <section className="space-y-4">
            <div
              className={`flex flex-wrap items-center justify-between gap-3 ${
                liveResults.length === 1 ? 'mx-auto max-w-3xl' : ''
              }`}
            >
              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  {mode === 'company' ? 'Opportunity Intelligence Result' : 'Discovered Opportunities'}
                </h2>
                <p className="text-xs text-slate-500">
                  {mode === 'company'
                    ? 'Automatically saved to your workspace below with Outreach Studio drafts.'
                    : `Showing ${liveResults.length} streamed opportunity cards.`}
                </p>
              </div>

              {liveResults.length > 1 && (
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setSheetsModalOpen(true)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-300 bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-emerald-800 transition hover:bg-emerald-100"
                  >
                    <FileSpreadsheet className="h-4 w-4" />
                    Send to Google Sheet
                  </button>
                  <button
                    type="button"
                    onClick={handleSaveAllLive}
                    disabled={allLiveSaved}
                    className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold transition ${
                      allLiveSaved
                        ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200'
                        : 'bg-indigo-600 text-white hover:bg-indigo-700'
                    }`}
                  >
                    {allLiveSaved ? (
                      <>
                        <CheckCheck className="h-4 w-4" />
                        All Saved
                      </>
                    ) : (
                      <>
                        <BookmarkPlus className="h-4 w-4" />
                        Save All ({liveResults.length})
                      </>
                    )}
                  </button>
                </div>
              )}
            </div>

            <div
              className={`grid gap-5 ${
                liveResults.length === 1 ? 'mx-auto max-w-3xl grid-cols-1' : 'lg:grid-cols-2'
              }`}
            >
              {liveResults.map((card) => {
                const savedVersion = savedCards.find((s) => s.webId === card.webId);
                return (
                  <CompanyCard
                    key={card.webId}
                    card={savedVersion || card}
                    isSaved={savedWebIds.has(card.webId)}
                    onSave={saveCard}
                    onStatusChange={updateCardStatus}
                    onDelete={deleteCard}
                    onOpenDetail={setDetailCard}
                    onOpenOutreach={setOutreachCard}
                    onToggleFeedback={handleToggleFeedback}
                    onFindSimilar={handleFindSimilar}
                  />
                );
              })}
            </div>
          </section>
        )}

        {/* Saved Workspace */}
        <SavedGrid
          cards={savedCards}
          loading={savedLoading}
          onStatusChange={updateCardStatus}
          onDelete={deleteCard}
          onOpenDetail={setDetailCard}
          onOpenOutreach={setOutreachCard}
          onToggleFeedback={handleToggleFeedback}
          onFindSimilar={handleFindSimilar}
          onOpenSheets={() => setSheetsModalOpen(true)}
        />
      </main>

      <footer className="border-t border-slate-200 bg-white px-4 py-5 text-center text-xs text-slate-500 sm:px-6">
        <p className="mx-auto max-w-4xl">
          Company intelligence, social links, and contact patterns are gathered from public sources
          and AI analysis. Inferred needs are hypotheses; verify contact details and respect opt-out
          and anti-spam laws before outreach.{' '}
          <Link to="/legal" className="font-medium text-indigo-600 hover:underline">
            Data &amp; Privacy Notes
          </Link>
        </p>
      </footer>

      <OfferModal
        isOpen={offerModalOpen}
        initialOffer={offerProfile}
        onClose={() => setOfferModalOpen(false)}
        onSave={saveOfferProfile}
      />

      <CardDetailModal
        card={detailCard}
        onClose={() => setDetailCard(null)}
        onSaveNotes={updateCardNotes}
        onStatusChange={updateCardStatus}
      />

      <OutreachDrawer
        card={outreachCard}
        offerProfile={offerProfile}
        onClose={() => setOutreachCard(null)}
        onSaveDrafts={updateCardOutreach}
      />

      <GoogleSheetsModal
        isOpen={sheetsModalOpen}
        cardsToSync={liveResults.length > 0 ? liveResults : savedCards}
        onClose={() => setSheetsModalOpen(false)}
        onImportCards={async (imported) => {
          await saveCardsBatch(imported);
          setLiveResults(imported);
        }}
      />
    </div>
  );
}
