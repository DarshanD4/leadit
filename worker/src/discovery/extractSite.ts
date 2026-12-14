import * as cheerio from 'cheerio';
import { getCachedValue, setCachedValue } from '../cache/edgeCache';
import { SearchLocation, SiteEvidence } from '../types';

const USER_AGENT =
  'LeaditBot/1.0 (+https://leadfit-a84e5.web.app; B2B public company metadata extractor)';

const EMAIL_IGNORE_PATTERNS = [
  /\.(png|jpe?g|gif|svg|webp|ico|css|js|woff2?)$/i,
  /@([a-z0-9-]+\.)*(example\.com|mysite\.com|domain\.com|email\.com|test\.com|sentry\.io|wixpress\.com|wix\.com|w3\.org|schema\.org|googleapis\.com|cloudflare\.com)$/i,
  /^(noreply|no-reply|donotreply|mailer-daemon)@/i,
  /^[a-f0-9]{16,}@/i,
];

function isValidPublicEmail(email: string): boolean {
  const clean = email.trim().toLowerCase();
  if (clean.length < 6 || clean.length > 80) return false;
  if (!/^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,6}$/.test(clean)) return false;
  return !EMAIL_IGNORE_PATTERNS.some((pattern) => pattern.test(clean));
}

function normalizePhone(raw: string): string | null {
  const cleaned = raw
    .replace(/^tel:/i, '')
    .split('?')[0]
    .replace(/[\u00A0\s]+/g, ' ')
    .trim();
  const digits = cleaned.replace(/\D/g, '');
  if (digits.length < 8 || digits.length > 15) return null;
  if (/^(\d)\1+$/.test(digits)) return null;
  // Filter obvious date/year-like strings e.g. 20242025 or 01012025
  if (/^(19|20)\d{6}$/.test(digits)) return null;
  return cleaned.length > 22 ? digits : cleaned;
}

function extractPhonesFromText(text: string): string[] {
  const found: string[] = [];
  const patterns = [
    /(?:\+?\d{1,3}[\s.-]?)?\(?\d{3,5}\)?[\s.-]\d{3,4}[\s.-]\d{3,4}/g,
    /(?:\+91[\s.-]?|0)?[6-9]\d{4}[\s.-]?\d{5}\b/g,
    /\b04\d{2}[\s.-]?\d{6,7}\b/g,
  ];
  for (const regex of patterns) {
    const matches = text.match(regex);
    if (!matches) continue;
    for (const m of matches) {
      const norm = normalizePhone(m);
      if (norm) found.push(norm);
    }
  }
  return Array.from(new Set(found)).slice(0, 8);
}

function normalizeSocialUrl(raw: string): string | null {
  try {
    const parsed = new URL(raw);
    parsed.hash = '';
    parsed.search = '';
    return parsed.toString().replace(/\/$/, '');
  } catch {
    return null;
  }
}

async function fetchLimitedHtml(
  url: string,
  timeoutMs: number,
  maxBytes: number
): Promise<{ html: string; finalUrl: string } | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const res = await fetch(url, {
      signal: controller.signal,
      redirect: 'follow',
      headers: {
        'User-Agent': USER_AGENT,
        Accept: 'text/html,application/xhtml+xml',
      },
    });

    if (!res.ok) return null;
    const contentType = res.headers.get('content-type') || '';
    if (!contentType.includes('text/html') && !contentType.includes('application/xhtml')) {
      return null;
    }

    const finalUrl = res.url || url;
    const reader = res.body?.getReader();
    if (!reader) {
      const text = await res.text();
      return { html: text.slice(0, maxBytes), finalUrl };
    }

    const chunks: Uint8Array[] = [];
    let totalBytes = 0;

    while (true) {
      const { done, value } = await reader.read();
      if (done || !value) break;
      const remaining = maxBytes - totalBytes;
      if (remaining <= 0) {
        await reader.cancel();
        break;
      }
      if (value.byteLength > remaining) {
        chunks.push(value.subarray(0, remaining));
        totalBytes += remaining;
        await reader.cancel();
        break;
      }
      chunks.push(value);
      totalBytes += value.byteLength;
    }

    const merged = new Uint8Array(totalBytes);
    let offset = 0;
    for (const chunk of chunks) {
      merged.set(chunk, offset);
      offset += chunk.byteLength;
    }

    return { html: new TextDecoder('utf-8').decode(merged), finalUrl };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

function parsePageHtml(
  html: string,
  pagePath: string,
  pageFullUrl: string,
  baseUrl: string,
  acc: {
    titles: string[];
    descriptions: string[];
    jsonLdParts: string[];
    emails: Set<string>;
    phones: Set<string>;
    companyLinkedin: Set<string>;
    peopleLinkedin: Set<string>;
    instagram: Set<string>;
    textChunks: string[];
    pagesFetched: string[];
    fetchedPageUrls: Set<string>;
    discoveredAboutUrls: Set<string>;
    discoveredContactUrls: Set<string>;
    discoveredCareerUrls: Set<string>;
  }
) {
  acc.pagesFetched.push(pagePath);
  acc.fetchedPageUrls.add(pageFullUrl);
  const $ = cheerio.load(html);

  const title = $('title').first().text().trim();
  if (title) acc.titles.push(title);

  const metaDesc =
    $('meta[name="description"]').attr('content')?.trim() ||
    $('meta[property="og:description"]').attr('content')?.trim() ||
    '';
  if (metaDesc) acc.descriptions.push(metaDesc);

  $('script[type="application/ld+json"]').each((_, el) => {
    const raw = $(el).text().trim();
    if (raw && raw.length < 4000) {
      acc.jsonLdParts.push(raw);
      for (const p of extractPhonesFromText(raw)) {
        acc.phones.add(p);
      }
    }
  });

  $('a[href]').each((_, el) => {
    const href = ($(el).attr('href') || '').trim();
    if (!href) return;
    const lower = href.toLowerCase();

    if (lower.startsWith('mailto:')) {
      const candidate = href.slice(7).split('?')[0].trim();
      if (isValidPublicEmail(candidate)) {
        acc.emails.add(candidate.toLowerCase());
      }
      return;
    }

    if (lower.startsWith('tel:')) {
      const phone = normalizePhone(href);
      if (phone) {
        acc.phones.add(phone);
      }
      return;
    }

    if (lower.includes('linkedin.com/company/')) {
      const norm = normalizeSocialUrl(href);
      if (norm) acc.companyLinkedin.add(norm);
      return;
    }
    if (lower.includes('linkedin.com/in/')) {
      const norm = normalizeSocialUrl(href);
      if (norm) acc.peopleLinkedin.add(norm);
      return;
    }
    if (lower.includes('instagram.com/')) {
      if (
        !lower.includes('/p/') &&
        !lower.includes('/reel/') &&
        !lower.includes('/explore/') &&
        !lower.includes('/accounts/')
      ) {
        const norm = normalizeSocialUrl(href);
        if (norm) acc.instagram.add(norm);
      }
      return;
    }

    if (pagePath === '/') {
      try {
        const resolved = new URL(href, baseUrl);
        if (resolved.origin === new URL(baseUrl).origin) {
          const p = resolved.pathname.toLowerCase();
          if (
            p !== '/' &&
            p.length < 60 &&
            /(about|our-story|who-we-are|company|team|leadership|founders|management)/.test(p)
          ) {
            acc.discoveredAboutUrls.add(resolved.pathname);
          }
          if (p !== '/' && p.length < 50 && /(contact|get-in-touch|reach-us)/.test(p)) {
            acc.discoveredContactUrls.add(resolved.pathname);
          }
          if (p !== '/' && p.length < 50 && /(career|careers|jobs|hiring|join-us)/.test(p)) {
            acc.discoveredCareerUrls.add(resolved.pathname);
          }
        }
      } catch {
        // Ignore malformed relative href
      }
    }
  });

  $('script, style, noscript, svg').remove();
  const bodyHtml = $('body').html() || '';
  const cleanPageText = cheerio
    .load(bodyHtml.replace(/</g, ' <'))
    .text()
    .replace(/\s+/g, ' ')
    .trim();
  if (cleanPageText) {
    acc.textChunks.push(`[PAGE ${pagePath} | URL: ${pageFullUrl}] ${cleanPageText}`);
  }

  const emailMatches = cleanPageText.match(
    /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,6}(?![a-zA-Z])/g
  );
  if (emailMatches) {
    for (const email of emailMatches) {
      if (isValidPublicEmail(email)) {
        acc.emails.add(email.toLowerCase());
      }
    }
  }

  for (const phone of extractPhonesFromText(cleanPageText)) {
    acc.phones.add(phone);
  }
}

function stripLegalSuffixes(name: string): string {
  return name
    .replace(/\b(pvt\.?\s*ltd\.?|private\s+limited|limited|ltd\.?|llp|inc\.?|llc|corp\.?|co\.?)\b/gi, '')
    .replace(/[|–—-].*$/, '')
    .replace(/\s+/g, ' ')
    .trim();
}

async function enrichViaSerper(
  domain: string,
  companyName: string,
  location: SearchLocation | undefined,
  targetBuyerRoles: string[] | undefined,
  serperApiKey: string,
  deepMode: boolean
): Promise<{
  snippets: string[];
  companyLinkedin: string[];
  peopleLinkedin: string[];
  instagram: string[];
  emails: string[];
  phones: string[];
  sourceUrls: string[];
}> {
  const cleanName = stripLegalSuffixes(companyName) || domain.split('.')[0];
  const domainRoot = domain.split('.')[0].toLowerCase();
  const nameTokens = cleanName
    .toLowerCase()
    .split(/\s+/)
    .filter((t) => t.length >= 3);

  const customRoles = (targetBuyerRoles || [])
    .map((r) => r.trim())
    .filter(Boolean)
    .slice(0, 4);
  const roleTerms = Array.from(
    new Set([
      ...customRoles.map((r) => `"${r}"`),
      '"Director"',
      '"Head"',
      '"Manager"',
      '"Founder"',
      '"CEO"',
    ])
  )
    .slice(0, 6)
    .join(' OR ');

  const loc = [location?.city?.trim(), location?.country?.trim()].filter(Boolean).join(' ');
  // Keep batch enrichment to 1 subrequest so Worker stays safely below CF 50-subrequest cap
  const queries = deepMode
    ? [
        `site:${domain} (about OR team OR leadership OR contact OR phone OR careers)`,
        `site:linkedin.com/in ("${cleanName}" OR "${domain}") (${roleTerms}) ${loc}`.trim(),
        `site:linkedin.com/company "${cleanName}" ${loc}`.trim(),
        `"@${domain}" OR ("${cleanName}" ${loc} ("email" OR "phone" OR "contact"))`.trim(),
      ]
    : [
        `(site:${domain} OR "${cleanName}") (${roleTerms} OR "contact" OR "phone" OR "@${domain}") ${loc}`.trim(),
      ];

  const responses = await Promise.allSettled(
    queries.map(async (q, queryIdx) => {
      const res = await fetch('https://google.serper.dev/search', {
        method: 'POST',
        headers: {
          'X-API-KEY': serperApiKey,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ q, num: deepMode && queryIdx === 1 ? 8 : 5 }),
      });
      if (!res.ok) return { queryIdx, items: [] };
      const data = (await res.json()) as {
        organic?: Array<{ title?: string; link?: string; snippet?: string }>;
      };
      return { queryIdx, items: data.organic || [] };
    })
  );

  const snippets: string[] = [];
  const companyLinkedin: string[] = [];
  const peopleLinkedin: string[] = [];
  const instagram: string[] = [];
  const emails: string[] = [];
  const phones: string[] = [];
  const sourceUrls: string[] = [];

  for (const res of responses) {
    if (res.status !== 'fulfilled') continue;
    const { queryIdx, items } = res.value;
    for (const item of items) {
      const link = item.link || '';
      const titleAndSlug = `${item.title || ''} ${link}`.toLowerCase();
      const combinedText = `${titleAndSlug} ${item.snippet || ''}`.toLowerCase();

      if (queryIdx === 1 || queryIdx === 2) {
        const targetToCheck = queryIdx === 2 ? titleAndSlug : combinedText;
        const matchesCompany =
          targetToCheck.includes(domain.toLowerCase()) ||
          targetToCheck.includes(domainRoot) ||
          (nameTokens.length > 0 && nameTokens.every((t) => targetToCheck.includes(t)));
        if (!matchesCompany) continue;
      }

      if (link.includes('linkedin.com/company/')) {
        const norm = normalizeSocialUrl(link);
        if (norm) companyLinkedin.push(norm);
      } else if (link.includes('linkedin.com/in/')) {
        const norm = normalizeSocialUrl(link);
        if (norm) peopleLinkedin.push(norm);
      } else if (link.includes('instagram.com/')) {
        const norm = normalizeSocialUrl(link);
        if (norm) instagram.push(norm);
      }

      if (link) sourceUrls.push(link);

      const combinedRaw = `${item.title || ''} ${item.snippet || ''}`;
      const foundEmails = combinedRaw.match(
        /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g
      );
      if (foundEmails) {
        for (const em of foundEmails) {
          if (isValidPublicEmail(em)) emails.push(em.toLowerCase());
        }
      }

      for (const ph of extractPhonesFromText(combinedRaw)) {
        phones.push(ph);
      }

      if (item.title || item.snippet) {
        snippets.push(
          `[Google Index: ${item.title || link} | URL: ${link}] ${item.snippet || ''}`
        );
      }
    }
  }

  return { snippets, companyLinkedin, peopleLinkedin, instagram, emails, phones, sourceUrls };
}

/**
 * Smart edge-cached scraper with deep About + Careers discovery and role-aware LinkedIn enrichment.
 */
export async function extractSite(
  domain: string,
  options: {
    timeoutMs?: number;
    maxChars?: number;
    deepMode?: boolean;
    serperApiKey?: string;
    companyName?: string;
    location?: SearchLocation;
    targetBuyerRoles?: string[];
  } = {}
): Promise<SiteEvidence> {
  const startedAt = Date.now();
  const deepMode = options.deepMode ?? true;
  const timeoutMs = options.timeoutMs ?? (deepMode ? 6500 : 4000);
  const maxBytes = deepMode ? 3 * 1024 * 1024 : 1500 * 1024;
  const maxChars = options.maxChars ?? (deepMode ? 9500 : 3200);
  const roleTag = (options.targetBuyerRoles || []).slice(0, 2).join(',').toLowerCase();
  const cacheKey = `site:v12:${domain}:${deepMode ? 'deep' : 'fast'}:${roleTag}`;
  const observedAt = new Date().toISOString().slice(0, 10);

  const cached = await getCachedValue<SiteEvidence>(cacheKey);
  if (cached) {
    return {
      ...cached,
      fromCache: true,
      durationMs: Date.now() - startedAt,
    };
  }

  let websiteUrl = `https://${domain}`;
  const acc = {
    titles: [] as string[],
    descriptions: [] as string[],
    jsonLdParts: [] as string[],
    emails: new Set<string>(),
    phones: new Set<string>(),
    companyLinkedin: new Set<string>(),
    peopleLinkedin: new Set<string>(),
    instagram: new Set<string>(),
    textChunks: [] as string[],
    pagesFetched: [] as string[],
    fetchedPageUrls: new Set<string>(),
    discoveredAboutUrls: new Set<string>(),
    discoveredContactUrls: new Set<string>(),
    discoveredCareerUrls: new Set<string>(),
  };

  const homeResult = await fetchLimitedHtml(`${websiteUrl}/`, timeoutMs, maxBytes);
  const homeHtml = homeResult?.html || null;
  if (homeResult?.finalUrl) {
    try {
      const parsedFinal = new URL(homeResult.finalUrl);
      if (parsedFinal.hostname.replace(/^www\./, '').toLowerCase() === domain) {
        websiteUrl = `${parsedFinal.origin}/`;
      }
    } catch {
      // Keep default websiteUrl
    }
  }
  if (homeHtml) {
    parsePageHtml(homeHtml, '/', websiteUrl, websiteUrl, acc);
  }

  const needsMoreEvidence =
    deepMode || acc.emails.size === 0 || (acc.companyLinkedin.size === 0 && acc.instagram.size === 0);

  if (homeHtml && needsMoreEvidence) {
    const baseOrigin = websiteUrl.replace(/\/$/, '');
    const secondaryPaths = new Set<string>();

    if (deepMode) {
      const aboutCandidates = Array.from(acc.discoveredAboutUrls).slice(0, 2);
      if (aboutCandidates.length > 0) {
        for (const p of aboutCandidates) secondaryPaths.add(p);
      } else {
        secondaryPaths.add('/about');
        secondaryPaths.add('/about-us');
      }

      const contactCandidates = Array.from(acc.discoveredContactUrls).slice(0, 1);
      secondaryPaths.add(contactCandidates[0] || '/contact');

      const careerCandidates = Array.from(acc.discoveredCareerUrls).slice(0, 1);
      secondaryPaths.add(careerCandidates[0] || '/careers');
    } else {
      // Fast batch mode: pick at most 1 secondary page (Contact or About) to stay safely within CF 50 subrequests
      const contactCandidate = Array.from(acc.discoveredContactUrls)[0];
      const aboutCandidate = Array.from(acc.discoveredAboutUrls)[0];
      secondaryPaths.add(contactCandidate || aboutCandidate || '/contact');
    }

    const subResults = await Promise.allSettled(
      Array.from(secondaryPaths)
        .slice(0, deepMode ? 4 : 1)
        .map(async (path) => {
          const fullUrl = `${baseOrigin}${path}`;
          const fetched = await fetchLimitedHtml(fullUrl, timeoutMs, maxBytes);
          return { path, fullUrl: fetched?.finalUrl || fullUrl, html: fetched?.html || null };
        })
    );

    for (const item of subResults) {
      if (item.status === 'fulfilled' && item.value.html) {
        parsePageHtml(item.value.html, item.value.path, item.value.fullUrl, websiteUrl, acc);
      }
    }
  }

  const rawTextLength = acc.textChunks.join(' ').length;

  if (
    options.serperApiKey &&
    (deepMode || rawTextLength < 450 || (acc.emails.size === 0 && acc.phones.size === 0))
  ) {
    const enriched = await enrichViaSerper(
      domain,
      options.companyName || acc.titles[0] || domain,
      options.location,
      options.targetBuyerRoles,
      options.serperApiKey,
      deepMode
    ).catch(() => null);

    if (enriched) {
      for (const s of enriched.snippets) acc.textChunks.push(s);
      for (const u of enriched.companyLinkedin) acc.companyLinkedin.add(u);
      for (const u of enriched.peopleLinkedin) acc.peopleLinkedin.add(u);
      for (const u of enriched.instagram) acc.instagram.add(u);
      for (const em of enriched.emails) acc.emails.add(em);
      for (const ph of enriched.phones) acc.phones.add(ph);
      for (const src of enriched.sourceUrls) acc.fetchedPageUrls.add(src);
    }
  }

  const evidence: SiteEvidence = {
    domain,
    websiteUrl,
    title: acc.titles[0] || domain,
    description: acc.descriptions[0] || '',
    jsonLdSummary: acc.jsonLdParts.slice(0, 2).join('\n').slice(0, 1500),
    publicEmails: Array.from(acc.emails).slice(0, 10),
    publicPhones: Array.from(acc.phones).slice(0, 8),
    companyLinkedinUrls: Array.from(acc.companyLinkedin).slice(0, 5),
    peopleLinkedinUrls: Array.from(acc.peopleLinkedin).slice(0, 10),
    instagramUrls: Array.from(acc.instagram).slice(0, 5),
    cleanText: acc.textChunks.join('\n\n').slice(0, maxChars),
    pagesFetched: acc.pagesFetched,
    fetchedPageUrls: Array.from(acc.fetchedPageUrls).slice(0, 12),
    observedAt,
    fromCache: false,
    durationMs: Date.now() - startedAt,
  };

  if (evidence.pagesFetched.length > 0 || evidence.cleanText.length > 0) {
    await setCachedValue(cacheKey, evidence, 14400);
  }

  return evidence;
}
