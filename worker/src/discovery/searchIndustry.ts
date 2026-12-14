import { getCachedValue, setCachedValue } from '../cache/edgeCache';
import { discoverDomainsViaGemini } from '../llm/gemini';
import { DiscoveredDomain, Env, SearchLocation } from '../types';
import { normalizeDomain } from './resolveDomain';

const BLOCKED_ROOT_DOMAINS = new Set([
  'linkedin.com',
  'wikipedia.org',
  'instagram.com',
  'facebook.com',
  'fb.com',
  'twitter.com',
  'x.com',
  'youtube.com',
  'youtu.be',
  'crunchbase.com',
  'g2.com',
  'capterra.com',
  'trustpilot.com',
  'glassdoor.com',
  'glassdoor.co.in',
  'indeed.com',
  'naukri.com',
  'foundit.in',
  'shine.com',
  'michaelpage.co.in',
  'michaelpage.com',
  'randstad.in',
  'reddit.com',
  'medium.com',
  'forbes.com',
  'forbesindia.com',
  'techcrunch.com',
  'bloomberg.com',
  'businessinsider.com',
  'reuters.com',
  'reutersconnect.com',
  'clutch.co',
  'goodfirms.co',
  'designrush.com',
  'sortlist.com',
  'tracxn.com',
  'ambitionbox.com',
  'justdial.com',
  'indiamart.com',
  'sulekha.com',
  'amazon.com',
  'amazon.in',
  'flipkart.com',
  'yelp.com',
  'quora.com',
  'pinterest.com',
  'tiktok.com',
  'github.com',
  'play.google.com',
  'apps.apple.com',
  'apple.com',
  'substack.com',
  'producthunt.com',
  'pitchbook.com',
  'zoominfo.com',
  'apollo.io',
  'rocketreach.co',
  'wellfound.com',
  'angel.co',
  'duckduckgo.com',
  'google.com',
  'bing.com',
  'yahoo.com',
  'shopify.com',
  'yourstory.com',
  'inc42.com',
  'economictimes.com',
  'livemint.com',
  'moneycontrol.com',
  'mid-day.com',
  'ndtv.com',
  'hindustantimes.com',
  'indianexpress.com',
  'timesofindia.com',
  'scribd.com',
  'statista.com',
  'builtwith.com',
  'similarweb.com',
  'zomato.com',
  'swiggy.com',
  'tripadvisor.com',
  'beststartup.in',
  'beststartup.us',
  'startuptalky.com',
  'builtinbengaluru.in',
  'builtin.com',
  'growthlist.co',
  'failory.com',
  'seedtable.com',
  'f6s.com',
  'betalist.com',
  'cbinsights.com',
  'dealroom.co',
  'eventbrite.com',
  'eventbrite.co.uk',
  'meetup.com',
  'thehindubusinessline.com',
  'thehindu.com',
  'socialsamosa.com',
  'indiatimes.com',
  'news18.com',
  'firstpost.com',
  'businesstoday.in',
  'gadgets360.com',
  '91mobiles.com',
  'smartprix.com',
  'gsmarena.com',
  'researchgate.net',
  'academia.edu',
  'worldwidejournals.com',
  'springer.com',
  'sciencedirect.com',
  'ieee.org',
  'arxiv.org',
  'ssrn.com',
  'jstor.org',
  'wiley.com',
  'tandfonline.com',
  'sagepub.com',
  'ijcrt.org',
  'ijrar.org',
  'semanticscholar.org',
  'coursera.org',
  'udemy.com',
  'slideshare.net',
  'wa.me',
  'whatsapp.com',
  'infoisinfo.co.in',
  'infoisinfo.com',
  'fonearena.com',
  'mysmartprice.com',
  'gizbot.com',
  'asklaila.com',
  'yellowpages.in',
]);

function getRegistrableDomain(hostname: string): string {
  const clean = normalizeDomain(hostname);
  const parts = clean.split('.');
  if (parts.length <= 2) return clean;
  const lastTwo = parts.slice(-2).join('.');
  if (/^(co|com|org|net|gov|edu)\.[a-z]{2}$/.test(lastTwo) && parts.length >= 3) {
    return parts.slice(-3).join('.');
  }
  return lastTwo;
}

export function isAllowedCompanyDomain(rawUrl: string): string | null {
  try {
    const parsed = new URL(rawUrl.startsWith('http') ? rawUrl : `https://${rawUrl}`);
    if (!parsed.protocol.startsWith('http')) return null;
    const domain = getRegistrableDomain(parsed.hostname);
    if (!domain || !domain.includes('.')) return null;
    if (/\.gov(\.[a-z]{2})?$/.test(domain)) return null;

    if (BLOCKED_ROOT_DOMAINS.has(domain)) return null;
    for (const blocked of BLOCKED_ROOT_DOMAINS) {
      if (domain.endsWith(`.${blocked}`)) return null;
    }
    return domain;
  } catch {
    return null;
  }
}

const LISTICLE_TITLE_PATTERN =
  /^\s*(top\s+\d+|\d+\s+(best|top|leading|popular)|best\s+\d+|list\s+of\b)/i;

const NON_COMPANY_TITLE_OR_URL_PATTERN =
  /\b(journal|issn|volume\s+\d+|issue\s+\d+|research\s+paper|case\s+study\s+on|impact\s+of\s+mobile|study\s+on|pdf\b)\b/i;

function isListicleOrBlogResult(title?: string, url?: string): boolean {
  if (title && (LISTICLE_TITLE_PATTERN.test(title) || NON_COMPANY_TITLE_OR_URL_PATTERN.test(title))) {
    return true;
  }
  if (url) {
    if (/\.pdf($|\?)/i.test(url)) return true;
    try {
      const p = new URL(url).pathname.toLowerCase();
      if (/\/(top-\d+|best-\d+|list-of-|category\/|tag\/|jobs\/|publication\/|paper\/|article\/)/.test(p)) {
        return true;
      }
    } catch {
      // Ignore invalid URL
    }
  }
  return false;
}

function collectBalancedPages(
  pageBuckets: Array<{
    page: number;
    items: Array<{
      link: string;
      title?: string;
      snippet?: string;
      address?: string;
      phone?: string;
    }>;
  }>,
  limit: number,
  discoverySource: string
): DiscoveredDomain[] {
  const seen = new Set<string>();
  const perPage = Math.max(1, Math.ceil(limit / Math.max(1, pageBuckets.length)));
  const results: DiscoveredDomain[] = [];
  const overflow: DiscoveredDomain[] = [];

  for (const bucket of pageBuckets) {
    let addedForPage = 0;
    for (const item of bucket.items) {
      if (isListicleOrBlogResult(item.title, item.link)) continue;
      const domain = isAllowedCompanyDomain(item.link);
      if (!domain || seen.has(domain)) continue;
      seen.add(domain);

      const entry: DiscoveredDomain = {
        domain,
        title: item.title || domain,
        snippet: item.snippet || '',
        searchPage: bucket.page,
        discoverySource,
        address: item.address,
        phone: item.phone,
      };

      if (addedForPage < perPage) {
        results.push(entry);
        addedForPage += 1;
      } else {
        overflow.push(entry);
      }
    }
  }

  for (const extra of overflow) {
    if (results.length >= limit) break;
    results.push(extra);
  }

  return results.slice(0, limit);
}

/**
 * Queries Google Custom Search JSON API across Pages 1, 2, and 3 (start=1, 11, 21) in parallel.
 */
async function searchViaGoogleCse(
  fullQuery: string,
  limit: number,
  apiKey: string,
  cx: string
): Promise<DiscoveredDomain[]> {
  const pages = [
    { page: 1, start: 1 },
    { page: 2, start: 11 },
    { page: 3, start: 21 },
  ];

  const responses = await Promise.allSettled(
    pages.map(async ({ page, start }) => {
      const url = `https://www.googleapis.com/customsearch/v1?key=${encodeURIComponent(
        apiKey
      )}&cx=${encodeURIComponent(cx)}&q=${encodeURIComponent(fullQuery)}&start=${start}&num=10`;
      const res = await fetch(url);
      if (!res.ok) return { page, items: [] };
      const data = (await res.json()) as {
        items?: Array<{ link: string; title?: string; snippet?: string }>;
      };
      return { page, items: data.items || [] };
    })
  );

  const buckets = responses
    .filter(
      (
        r
      ): r is PromiseFulfilledResult<{
        page: number;
        items: Array<{ link: string; title?: string; snippet?: string }>;
      }> => r.status === 'fulfilled'
    )
    .map((r) => r.value);

  return collectBalancedPages(buckets, limit, 'google_cse');
}

function inferGlCode(country?: string, city?: string): string | undefined {
  const c = (country || '').trim().toLowerCase();
  const ct = (city || '').trim().toLowerCase();
  if (c === 'india' || c === 'in' || (!c && /^(coimbatore|chennai|bengaluru|bangalore|mumbai|delhi|hyderabad|pune|kochi|madurai|salem|erode|tiruppur)$/.test(ct))) {
    return 'in';
  }
  if (c === 'uae' || c === 'united arab emirates' || c === 'ae') return 'ae';
  if (c === 'usa' || c === 'united states' || c === 'us') return 'us';
  if (c === 'uk' || c === 'united kingdom' || c === 'gb') return 'gb';
  if (c === 'singapore' || c === 'sg') return 'sg';
  return undefined;
}

function matchesTargetLocation(
  text: string,
  targetCity: string,
  targetCountry: string,
  requireExplicitCity: boolean
): boolean {
  if (!targetCity) return true;
  const normalizedTarget = targetCity.trim().toLowerCase();
  const hay = text.toLowerCase();

  const isCoimbatore = normalizedTarget === 'coimbatore';
  const containsTargetCity =
    hay.includes(normalizedTarget) || (isCoimbatore && /\b641\d{3}\b/.test(hay));

  // Block foreign countries/regions/TLDs when searching inside India (or mismatching country)
  const normCountry = targetCountry.trim().toLowerCase();
  const isIndiaTarget = normCountry === 'india' || normCountry === 'in' || isCoimbatore;
  if (
    isIndiaTarget &&
    /(\b(uae|u\.a\.e|dubai|abu dhabi|sharjah|ajman|fujairah|ras al khaimah|qatar|doha|saudi arabia|riyadh|jeddah|oman|muscat|bahrain|kuwait|singapore|malaysia|kuala lumpur|usa|united states|california|new york|texas|london|united kingdom|uk|germany|berlin|australia|sydney|melbourne|toronto|canada)\b|\+971|\+966|\+974|\+968|\.(ae|sa|qa|uk|de|au|ca|sg)\b)/i.test(
      hay
    )
  ) {
    return false;
  }

  // Reject results whose text explicitly specifies a distant Indian metro without mentioning targetCity
  const otherIndianCities = [
    'chennai',
    'bengaluru',
    'bangalore',
    'mumbai',
    'navi mumbai',
    'thane',
    'delhi',
    'new delhi',
    'gurgaon',
    'gurugram',
    'noida',
    'hyderabad',
    'pune',
    'kolkata',
    'ahmedabad',
    'jaipur',
    'surat',
    'vadodara',
    'indore',
    'nagpur',
    'kochi',
    'ernakulam',
    'thiruvananthapuram',
    'madurai',
    'trichy',
    'tiruchirappalli',
    'salem',
    'erode',
    'tiruppur',
    'hosur',
    'visakhapatnam',
  ].filter((c) => c !== normalizedTarget);

  if (!containsTargetCity && otherIndianCities.some((other) => new RegExp(`\\b${other}\\b`, 'i').test(hay))) {
    return false;
  }

  if (requireExplicitCity) {
    return containsTargetCity;
  }
  return true;
}

/**
 * Queries Serper.dev Google Maps for real local businesses in the target city/country.
 */
async function searchViaSerperMaps(
  fullQuery: string,
  targetCity: string,
  targetCountry: string,
  locationLabel: string,
  gl: string | undefined,
  strictCity: boolean,
  limit: number,
  apiKey: string
): Promise<DiscoveredDomain[]> {
  const pages = [1, 2];
  const responses = await Promise.allSettled(
    pages.map(async (page) => {
      const payload: Record<string, unknown> = { q: fullQuery, page };
      if (gl) payload.gl = gl;
      if (locationLabel) payload.location = locationLabel;
      const res = await fetch('https://google.serper.dev/maps', {
        method: 'POST',
        headers: {
          'X-API-KEY': apiKey,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      });
      if (!res.ok) return { page, items: [] };
      const data = (await res.json()) as {
        places?: Array<{
          title?: string;
          website?: string;
          address?: string;
          phoneNumber?: string;
          category?: string;
        }>;
      };
      const items = (data.places || [])
        .filter((p) => p.website && !p.website.includes('google.com/goto'))
        .filter((p) => {
          if (!strictCity || !targetCity) return true;
          const addressText = (p.address || '').trim();
          const checkText = addressText || `${p.title || ''} ${p.website || ''}`;
          return matchesTargetLocation(checkText, targetCity, targetCountry, Boolean(addressText));
        })
        .map((p) => ({
          link: p.website!,
          title: p.title || '',
          snippet: [p.category, p.address, p.phoneNumber].filter(Boolean).join(' · '),
          address: p.address,
          phone: p.phoneNumber,
        }));
      return { page, items };
    })
  );

  const buckets: Array<{
    page: number;
    items: Array<{
      link: string;
      title?: string;
      snippet?: string;
      address?: string;
      phone?: string;
    }>;
  }> = [];
  for (const r of responses) {
    if (r.status === 'fulfilled') {
      buckets.push(r.value);
    }
  }

  return collectBalancedPages(buckets, limit, 'google_maps');
}

/**
 * Queries Serper.dev Google Search across Pages 1 and 2 in parallel.
 */
async function searchViaSerperWeb(
  fullQuery: string,
  locationLabel: string,
  targetCity: string,
  targetCountry: string,
  gl: string | undefined,
  strictCity: boolean,
  limit: number,
  apiKey: string
): Promise<DiscoveredDomain[]> {
  const pages = [1, 2];
  const cityBoost = strictCity && targetCity ? ` "${targetCity}"` : '';
  const filteredQuery = `${fullQuery}${cityBoost} -inurl:blog -"top 10" -"best " -site:researchgate.net -site:academia.edu -filetype:pdf`;
  const responses = await Promise.allSettled(
    pages.map(async (page) => {
      const payload: Record<string, unknown> = { q: filteredQuery, page, num: 10 };
      if (gl) payload.gl = gl;
      if (locationLabel) {
        payload.location = locationLabel;
      }
      const res = await fetch('https://google.serper.dev/search', {
        method: 'POST',
        headers: {
          'X-API-KEY': apiKey,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      });
      if (!res.ok) return { page, items: [] };
      const data = (await res.json()) as {
        organic?: Array<{ link: string; title?: string; snippet?: string }>;
      };
      const items = (data.organic || []).filter((item) => {
        if (!strictCity || !targetCity) return true;
        const text = `${item.title || ''} ${item.snippet || ''} ${item.link || ''}`;
        return matchesTargetLocation(text, targetCity, targetCountry, false);
      });
      return { page, items };
    })
  );

  const buckets = responses
    .filter(
      (
        r
      ): r is PromiseFulfilledResult<{
        page: number;
        items: Array<{ link: string; title?: string; snippet?: string }>;
      }> => r.status === 'fulfilled'
    )
    .map((r) => r.value);

  return collectBalancedPages(buckets, limit, 'serper_google');
}

async function searchViaTavily(
  fullQuery: string,
  limit: number,
  apiKey: string
): Promise<DiscoveredDomain[]> {
  const res = await fetch('https://api.tavily.com/search', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      api_key: apiKey,
      query: `${fullQuery} official website`,
      search_depth: 'basic',
      max_results: 15,
    }),
  });
  if (!res.ok) return [];

  const data = (await res.json()) as {
    results?: Array<{ url: string; title?: string; content?: string }>;
  };

  const seen = new Set<string>();
  const results: DiscoveredDomain[] = [];

  for (const [idx, item] of (data.results || []).entries()) {
    const domain = isAllowedCompanyDomain(item.url);
    if (!domain || seen.has(domain)) continue;
    seen.add(domain);
    results.push({
      domain,
      title: item.title || domain,
      snippet: item.content || '',
      searchPage: idx < 3 ? 1 : idx < 6 ? 2 : 3,
      discoverySource: 'tavily',
    });
    if (results.length >= limit) break;
  }

  return results;
}

export function formatLocationLabel(location?: SearchLocation): string {
  return [location?.city?.trim(), location?.country?.trim()].filter(Boolean).join(', ');
}

/**
 * Discovers up to `limit` unique company domains across Google Maps (when location is given) + Search Pages 1-3.
 */
export async function searchIndustry(
  industryQuery: string,
  location: SearchLocation | undefined,
  limit: number,
  env: Pick<
    Env,
    'GEMINI_API_KEY' | 'TAVILY_API_KEY' | 'GOOGLE_CSE_API_KEY' | 'GOOGLE_CSE_CX' | 'SERPER_API_KEY'
  >
): Promise<{ domains: DiscoveredDomain[]; fromCache: boolean }> {
  const cleanQuery = industryQuery.trim();
  if (!cleanQuery) {
    throw new Error('Industry query is empty');
  }

  const city = (location?.city || '').trim();
  const country = (location?.country || '').trim();
  const strictCity = Boolean(city) && location?.strictCity !== false;
  const gl = inferGlCode(country, city);
  const locationPhrase = [city, country || (gl === 'in' ? 'India' : '')].filter(Boolean).join(' ');
  const locationLabel = formatLocationLabel({
    city: city || undefined,
    country: country || (gl === 'in' ? 'India' : undefined),
  });
  const cacheKey = `industry:v7:${cleanQuery.toLowerCase()}:${city.toLowerCase()}:${country.toLowerCase()}:${strictCity ? 'strict' : 'broad'}:${limit}`;

  const cached = await getCachedValue<DiscoveredDomain[]>(cacheKey);
  if (cached && cached.length > 0) {
    return { domains: cached.slice(0, limit), fromCache: true };
  }

  const fullQuery = locationPhrase ? `${cleanQuery} ${locationPhrase}` : cleanQuery;
  // Cap candidate pool tightly to stay comfortably within Cloudflare Workers' 50-subrequest Free Plan limit
  const candidatePoolLimit = Math.min(7, limit);
  let domains: DiscoveredDomain[] = [];

  if (env.SERPER_API_KEY) {
    const hasLocation = Boolean(city || country);
    const mapsQuery =
      city && strictCity
        ? `${cleanQuery} in ${city}${country ? `, ${country}` : gl === 'in' ? ', India' : ''}`
        : fullQuery;
    const [mapsDomains, webDomains] = await Promise.all([
      hasLocation
        ? searchViaSerperMaps(
            mapsQuery,
            city,
            country || (gl === 'in' ? 'India' : ''),
            locationLabel,
            gl,
            strictCity,
            candidatePoolLimit,
            env.SERPER_API_KEY
          ).catch(() => [])
        : Promise.resolve([]),
      searchViaSerperWeb(
        fullQuery,
        locationLabel,
        city,
        country || (gl === 'in' ? 'India' : ''),
        gl,
        strictCity,
        candidatePoolLimit,
        env.SERPER_API_KEY
      ).catch(() => []),
    ]);

    const merged = new Map<string, DiscoveredDomain>();
    for (const item of [...mapsDomains, ...webDomains]) {
      if (!merged.has(item.domain)) {
        merged.set(item.domain, item);
      }
      if (merged.size >= candidatePoolLimit) break;
    }
    domains = Array.from(merged.values());
  }

  if (domains.length === 0 && env.GOOGLE_CSE_API_KEY && env.GOOGLE_CSE_CX) {
    domains = await searchViaGoogleCse(
      fullQuery,
      limit,
      env.GOOGLE_CSE_API_KEY,
      env.GOOGLE_CSE_CX
    ).catch(() => []);
  }

  if (domains.length === 0 && env.TAVILY_API_KEY) {
    domains = await searchViaTavily(fullQuery, limit, env.TAVILY_API_KEY).catch(() => []);
  }

  if (domains.length === 0) {
    const aiDomains = await discoverDomainsViaGemini({
      apiKey: env.GEMINI_API_KEY,
      query: cleanQuery,
      location,
      limit,
    });
    domains = aiDomains.filter((d) => isAllowedCompanyDomain(d.domain) !== null);
  }

  if (domains.length > 0) {
    await setCachedValue(cacheKey, domains, 1800);
  }

  return { domains: domains.slice(0, limit), fromCache: false };
}
