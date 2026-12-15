import { verifyFirebaseToken } from './auth/verifyFirebase';
import { extractSite } from './discovery/extractSite';
import { normalizeDomain, resolveDomain } from './discovery/resolveDomain';
import { formatLocationLabel, searchIndustry } from './discovery/searchIndustry';
import {
  analyzeIndustryBatch,
  analyzeSingleCompany,
  generateIcpFromDescription,
  generateOutreachDrafts,
} from './llm/gemini';
import {
  CompanyCardData,
  Env,
  OfferProfile,
  ScrapeProgressSummary,
  SearchLocation,
  SiteEvidence,
} from './types';

function getCorsHeaders(request: Request, env: Env): Record<string, string> {
  const origin = request.headers.get('Origin') || '';
  const allowedList = (env.ALLOWED_ORIGIN || 'http://localhost:5173')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  const allowOrigin =
    allowedList.includes('*') || allowedList.includes(origin)
      ? origin || allowedList[0]
      : allowedList[0] || '*';

  return {
    'Access-Control-Allow-Origin': allowOrigin,
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
  };
}

function jsonResponse(
  data: unknown,
  status: number,
  corsHeaders: Record<string, string>
): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json',
      ...corsHeaders,
    },
  });
}

function validateOfferProfile(offer: unknown): offer is OfferProfile {
  if (!offer || typeof offer !== 'object') return false;
  const o = offer as Record<string, unknown>;
  return (
    typeof o.productName === 'string' &&
    o.productName.trim().length > 0 &&
    typeof o.whatWeSell === 'string' &&
    o.whatWeSell.trim().length > 0 &&
    typeof o.problemsSolved === 'string' &&
    typeof o.idealCustomer === 'string'
  );
}

function buildFallbackEvidence(domain: string): SiteEvidence {
  return {
    domain,
    websiteUrl: `https://${domain}`,
    title: domain,
    description: '',
    jsonLdSummary: '',
    publicEmails: [],
    publicPhones: [],
    companyLinkedinUrls: [],
    peopleLinkedinUrls: [],
    instagramUrls: [],
    cleanText: '',
    pagesFetched: [],
    fetchedPageUrls: [],
    observedAt: new Date().toISOString().slice(0, 10),
    fromCache: false,
    durationMs: 0,
  };
}

function chunkArray<T>(items: T[], size: number): T[][] {
  const chunks: T[][] = [];
  for (let i = 0; i < items.length; i += size) {
    chunks.push(items.slice(i, i + size));
  }
  return chunks;
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const corsHeaders = getCorsHeaders(request, env);

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: corsHeaders });
    }

    const url = new URL(request.url);

    if (request.method === 'GET' && url.pathname === '/api/health') {
      return jsonResponse({ ok: true, service: 'leadit-worker' }, 200, corsHeaders);
    }

    if (request.method !== 'POST') {
      return jsonResponse({ error: 'Method not allowed' }, 405, corsHeaders);
    }

    if (!env.GEMINI_API_KEY) {
      return jsonResponse({ error: 'Worker missing GEMINI_API_KEY' }, 500, corsHeaders);
    }

    let authUser: { uid: string; email?: string; name?: string };
    try {
      authUser = await verifyFirebaseToken(
        request.headers.get('Authorization'),
        env.FIREBASE_PROJECT_ID
      );
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unauthorized';
      return jsonResponse({ error: message }, 401, corsHeaders);
    }
    const defaultSenderName = authUser.name || authUser.email?.split('@')[0];
    const defaultSenderEmail = authUser.email;

    const wantsStream =
      request.headers.get('Accept')?.includes('application/x-ndjson') ?? false;

    try {
      if (url.pathname === '/api/icp') {
        const body = (await request.json()) as {
          rawBusinessDescription?: string;
          clientUrl?: string;
        };
        const rawText = (body.rawBusinessDescription || '').trim();
        const explicitUrl = (body.clientUrl || '').trim();
        const urlMatch = rawText.match(/https?:\/\/[^\s]+|(?:www\.)?[a-z0-9-]+\.[a-z]{2,}(?:\/[^\s]*)?/i);
        const candidateUrl = explicitUrl || (urlMatch ? urlMatch[0] : '');
        const clientDomain = candidateUrl ? normalizeDomain(candidateUrl) : null;

        if (!clientDomain && rawText.length < 10) {
          return jsonResponse(
            { error: 'Provide a client website URL or describe the business in at least 10 characters.' },
            400,
            corsHeaders
          );
        }

        let clientSite: SiteEvidence | undefined;
        if (clientDomain) {
          clientSite = await extractSite(clientDomain, {
            deepMode: true,
            serperApiKey: env.SERPER_API_KEY,
          }).catch(() => undefined);
        }

        const icp = await generateIcpFromDescription({
          apiKey: env.GEMINI_API_KEY,
          model: env.GEMINI_SINGLE_MODEL || 'gemini-3.5-flash-lite',
          rawBusinessDescription: rawText,
          clientSite,
        });
        return jsonResponse({ icp }, 200, corsHeaders);
      }

      if (url.pathname === '/api/outreach') {
        const body = (await request.json()) as {
          card?: CompanyCardData;
          offerProfile?: OfferProfile;
          customInstruction?: string;
          senderName?: string;
          senderEmail?: string;
        };
        if (!body.card || !validateOfferProfile(body.offerProfile)) {
          return jsonResponse(
            { error: 'Missing company card or offerProfile for outreach generation.' },
            400,
            corsHeaders
          );
        }

        const drafts = await generateOutreachDrafts({
          apiKey: env.GEMINI_API_KEY,
          model: env.GEMINI_SINGLE_MODEL || 'gemini-3.5-flash-lite',
          card: body.card,
          offerProfile: body.offerProfile,
          customInstruction: body.customInstruction,
          senderName: body.senderName || defaultSenderName,
          senderEmail: body.senderEmail || defaultSenderEmail,
        });
        return jsonResponse({ drafts }, 200, corsHeaders);
      }

      if (url.pathname === '/api/company') {
        const body = (await request.json()) as {
          query?: string;
          location?: SearchLocation;
          offerProfile?: OfferProfile;
          senderName?: string;
          senderEmail?: string;
        };

        if (!body.query || typeof body.query !== 'string' || !body.query.trim()) {
          return jsonResponse({ error: 'Missing company query' }, 400, corsHeaders);
        }
        if (!validateOfferProfile(body.offerProfile)) {
          return jsonResponse(
            { error: 'Please complete your ICP / Offer Profile before analyzing a company.' },
            400,
            corsHeaders
          );
        }

        const query = body.query.trim();
        const location = body.location;
        const offerProfile = body.offerProfile;
        const companySenderName = body.senderName?.trim() || defaultSenderName;
        const companySenderEmail = body.senderEmail?.trim() || defaultSenderEmail;

        if (!wantsStream) {
          const resolved = await resolveDomain(query, location, env);
          const site = await extractSite(resolved.webId, {
            deepMode: true,
            serperApiKey: env.SERPER_API_KEY,
            companyName: resolved.companyName,
            location,
            targetBuyerRoles: offerProfile.targetBuyerRoles,
          });
          const card = await analyzeSingleCompany({
            apiKey: env.GEMINI_API_KEY,
            model: env.GEMINI_SINGLE_MODEL || 'gemini-3.5-flash-lite',
            resolved,
            site,
            offerProfile,
            location,
            senderName: companySenderName,
            senderEmail: companySenderEmail,
          });
          return jsonResponse({ card }, 200, corsHeaders);
        }

        return createNdjsonStream(corsHeaders, async (emit) => {
          const startedAt = Date.now();
          const summary: ScrapeProgressSummary = {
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
            activeLabel: `Resolving ${query}...`,
          };
          emit({ type: 'progress', summary });

          const resolved = await resolveDomain(query, location, env);
          summary.stage = 'scraping';
          summary.domainsFound = 1;
          summary.elapsedMs = Date.now() - startedAt;
          summary.activeLabel = `Scraping ${resolved.webId} (About, Contact, Careers)...`;
          emit({ type: 'progress', summary });

          const site = await extractSite(resolved.webId, {
            deepMode: true,
            serperApiKey: env.SERPER_API_KEY,
            companyName: resolved.companyName,
            location,
            targetBuyerRoles: offerProfile.targetBuyerRoles,
          });
          summary.stage = 'analyzing';
          summary.sitesScraped = 1;
          summary.pagesScraped = site.pagesFetched.length;
          summary.emailsFound = site.publicEmails.length;
          summary.phonesFound = site.publicPhones.length;
          summary.socialsFound =
            site.companyLinkedinUrls.length +
            site.peopleLinkedinUrls.length +
            site.instagramUrls.length;
          if (site.fromCache) summary.cacheHits += 1;
          summary.elapsedMs = Date.now() - startedAt;
          summary.activeLabel = `Scoring 7-factor opportunity & outreach for ${resolved.companyName}...`;
          emit({ type: 'progress', summary });

          const card = await analyzeSingleCompany({
            apiKey: env.GEMINI_API_KEY,
            model: env.GEMINI_SINGLE_MODEL || 'gemini-3.5-flash-lite',
            resolved,
            site,
            offerProfile,
            location,
            senderName: companySenderName,
            senderEmail: companySenderEmail,
          });

          summary.stage = 'done';
          summary.cardsReady = 1;
          summary.elapsedMs = Date.now() - startedAt;
          summary.activeLabel = `Complete in ${(summary.elapsedMs / 1000).toFixed(1)}s`;
          emit({ type: 'card', card, summary });
          emit({ type: 'done', summary });
        });
      }

      if (url.pathname === '/api/industry') {
        const body = (await request.json()) as {
          industryQuery?: string;
          location?: SearchLocation;
          offerProfile?: OfferProfile;
        };

        if (
          !body.industryQuery ||
          typeof body.industryQuery !== 'string' ||
          !body.industryQuery.trim()
        ) {
          return jsonResponse({ error: 'Missing industryQuery' }, 400, corsHeaders);
        }
        if (!validateOfferProfile(body.offerProfile)) {
          return jsonResponse(
            { error: 'Please complete your ICP / Offer Profile before surfing an industry.' },
            400,
            corsHeaders
          );
        }

        const industryQuery = body.industryQuery.trim();
        const location = body.location;
        const offerProfile = body.offerProfile;

        if (!wantsStream) {
          const { domains } = await searchIndustry(industryQuery, location, 6, env);
          if (domains.length === 0) {
            return jsonResponse(
              {
                error:
                  'No matching company websites found for this niche/location. Try broadening your query.',
              },
              404,
              corsHeaders
            );
          }

          const extractedResults = await Promise.allSettled(
            domains.map(async (item) => ({
              ...item,
              site: await extractSite(item.domain, {
                deepMode: false,
                serperApiKey: env.SERPER_API_KEY,
                companyName: item.title,
                location,
                targetBuyerRoles: offerProfile.targetBuyerRoles,
              }),
            }))
          );

          const batchItems = domains.map((item, idx) => {
            const res = extractedResults[idx];
            return res.status === 'fulfilled'
              ? res.value
              : { ...item, site: buildFallbackEvidence(item.domain) };
          });

          const cards = await analyzeIndustryBatch({
            apiKey: env.GEMINI_API_KEY,
            model: env.GEMINI_BATCH_MODEL || 'gemini-3.5-flash-lite',
            industryQuery,
            items: batchItems,
            offerProfile,
            location,
          });

          return jsonResponse({ cards }, 200, corsHeaders);
        }

        return createNdjsonStream(corsHeaders, async (emit) => {
          const startedAt = Date.now();
          const locLabel = formatLocationLabel(location);
          const summary: ScrapeProgressSummary = {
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
            activeLabel: locLabel
              ? `Scanning Maps & search pages 1–3 for "${industryQuery}" in ${locLabel}...`
              : `Scanning search pages 1–3 for "${industryQuery}"...`,
          };
          emit({ type: 'progress', summary });

          const { domains, fromCache: searchFromCache } = await searchIndustry(
            industryQuery,
            location,
            6,
            env
          );

          if (domains.length === 0) {
            emit({
              type: 'error',
              error:
                'No matching company websites found for this niche and location. Try broadening your query.',
            });
            return;
          }

          summary.stage = 'scraping';
          summary.domainsFound = domains.length;
          if (searchFromCache) summary.cacheHits += 1;
          summary.elapsedMs = Date.now() - startedAt;
          summary.activeLabel = `Found ${domains.length} websites across pages 1–3. Scraping HTML...`;
          emit({ type: 'progress', summary });

          // Score all up to 6 sites in a single Gemini Flash-Lite batch call to minimize API quota usage
          const groups = chunkArray(domains, 6);

          await Promise.all(
            groups.map(async (group) => {
              const scrapedGroup = await Promise.all(
                group.map(async (item) => {
                  const site = await extractSite(item.domain, {
                    deepMode: false,
                    serperApiKey: env.SERPER_API_KEY,
                    companyName: item.title,
                    location,
                    targetBuyerRoles: offerProfile.targetBuyerRoles,
                  }).catch(() => buildFallbackEvidence(item.domain));
                  summary.sitesScraped += 1;
                  summary.pagesScraped += site.pagesFetched.length;
                  summary.emailsFound += site.publicEmails.length;
                  summary.phonesFound = (summary.phonesFound || 0) + site.publicPhones.length + (item.phone ? 1 : 0);
                  summary.socialsFound +=
                    site.companyLinkedinUrls.length +
                    site.peopleLinkedinUrls.length +
                    site.instagramUrls.length;
                  if (site.fromCache) summary.cacheHits += 1;
                  summary.stage = 'analyzing';
                  summary.elapsedMs = Date.now() - startedAt;
                  summary.activeLabel = `Scraped ${summary.sitesScraped}/${domains.length} sites · Scoring opportunities...`;
                  emit({ type: 'progress', summary });
                  return { ...item, site };
                })
              );

              const cards: CompanyCardData[] = await analyzeIndustryBatch({
                apiKey: env.GEMINI_API_KEY,
                model: env.GEMINI_BATCH_MODEL || 'gemini-3.5-flash-lite',
                industryQuery,
                items: scrapedGroup,
                offerProfile,
                location,
              });

              for (const card of cards) {
                summary.cardsReady += 1;
                summary.elapsedMs = Date.now() - startedAt;
                emit({ type: 'card', card, summary });
              }
            })
          );

          summary.stage = 'done';
          summary.elapsedMs = Date.now() - startedAt;
          summary.activeLabel = `Scored ${summary.cardsReady} opportunity cards in ${(
            summary.elapsedMs / 1000
          ).toFixed(1)}s`;
          emit({ type: 'done', summary });
        });
      }

      return jsonResponse({ error: 'Route not found' }, 404, corsHeaders);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Internal worker error';
      return jsonResponse({ error: message }, 500, corsHeaders);
    }
  },
};

function createNdjsonStream(
  corsHeaders: Record<string, string>,
  runner: (emit: (event: Record<string, unknown>) => void) => Promise<void>
): Response {
  const { readable, writable } = new TransformStream();
  const writer = writable.getWriter();
  const encoder = new TextEncoder();

  const emit = (event: Record<string, unknown>) => {
    void writer.write(encoder.encode(`${JSON.stringify(event)}\n`));
  };

  void (async () => {
    try {
      await runner(emit);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Stream processing error';
      emit({ type: 'error', error: message });
    } finally {
      await writer.close();
    }
  })();

  return new Response(readable, {
    status: 200,
    headers: {
      'Content-Type': 'application/x-ndjson; charset=utf-8',
      'Cache-Control': 'no-cache',
      ...corsHeaders,
    },
  });
}
