import { getCachedValue, setCachedValue } from '../cache/edgeCache';
import { Env, ResolvedCompany, SearchLocation } from '../types';
import { searchIndustry } from './searchIndustry';

interface ClearbitSuggestion {
  name: string;
  domain: string;
  logo?: string;
}

export function normalizeDomain(raw: string): string {
  let value = raw.trim().toLowerCase();
  value = value.replace(/^https?:\/\//, '');
  value = value.split('/')[0].split('?')[0].split('#')[0];
  value = value.replace(/^www\./, '');
  value = value.replace(/:\d+$/, '');
  return value;
}

export function looksLikeDomain(raw: string): boolean {
  const cleaned = normalizeDomain(raw);
  return /^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(cleaned) && !cleaned.includes(' ');
}

function titleFromDomain(domain: string): string {
  const base = domain.split('.')[0] || domain;
  return base.charAt(0).toUpperCase() + base.slice(1);
}

async function queryClearbit(term: string): Promise<ClearbitSuggestion[]> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 3000);
  try {
    const res = await fetch(
      `https://autocomplete.clearbit.com/v1/companies/suggest?query=${encodeURIComponent(term)}`,
      {
        signal: controller.signal,
        headers: { Accept: 'application/json' },
      }
    );
    if (!res.ok) return [];
    const data = (await res.json()) as ClearbitSuggestion[];
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Resolves a company name or domain (with optional city/country disambiguation) into a domain (`webId`).
 */
export async function resolveDomain(
  query: string,
  location: SearchLocation | undefined,
  env: Pick<
    Env,
    'GEMINI_API_KEY' | 'TAVILY_API_KEY' | 'GOOGLE_CSE_API_KEY' | 'GOOGLE_CSE_CX' | 'SERPER_API_KEY'
  >
): Promise<ResolvedCompany> {
  const trimmed = query.trim();
  if (!trimmed) {
    throw new Error('Company query is empty');
  }

  const cityKey = (location?.city || '').trim().toLowerCase();
  const countryKey = (location?.country || '').trim().toLowerCase();
  const cacheKey = `resolve:v2:${trimmed.toLowerCase()}:${cityKey}:${countryKey}`;

  const cached = await getCachedValue<ResolvedCompany>(cacheKey);
  if (cached) return cached;

  const inputAsDomain = looksLikeDomain(trimmed) ? normalizeDomain(trimmed) : null;
  const searchTerm = inputAsDomain ? inputAsDomain.split('.')[0] : trimmed;
  const hasLocationHint = Boolean(cityKey || countryKey);

  const [clearbitMatches, locationSearch] = await Promise.all([
    queryClearbit(inputAsDomain || searchTerm),
    !inputAsDomain && hasLocationHint
      ? searchIndustry(trimmed, location, 3, env)
          .then((r) => r.domains)
          .catch(() => [])
      : Promise.resolve([]),
  ]);

  let resolved: ResolvedCompany | null = null;

  if (inputAsDomain) {
    const exactMatch = clearbitMatches.find(
      (s) => normalizeDomain(s.domain) === inputAsDomain
    );
    resolved = {
      companyName: exactMatch?.name || titleFromDomain(inputAsDomain),
      webId: inputAsDomain,
      logoUrl: exactMatch?.logo || `https://www.google.com/s2/favicons?domain=${encodeURIComponent(inputAsDomain)}&sz=128`,
    };
  } else if (hasLocationHint && locationSearch.length > 0) {
    const topWeb = locationSearch[0];
    const clearbitExact = clearbitMatches.find(
      (s) => normalizeDomain(s.domain) === topWeb.domain
    );
    resolved = {
      companyName: clearbitExact?.name || trimmed,
      webId: topWeb.domain,
      logoUrl: clearbitExact?.logo || `https://www.google.com/s2/favicons?domain=${encodeURIComponent(topWeb.domain)}&sz=128`,
    };
  } else if (clearbitMatches.length > 0) {
    const best = clearbitMatches[0];
    const webId = normalizeDomain(best.domain);
    resolved = {
      companyName: best.name || titleFromDomain(webId),
      webId,
      logoUrl: best.logo || `https://www.google.com/s2/favicons?domain=${encodeURIComponent(webId)}&sz=128`,
    };
  } else {
    const fallbackResults = await searchIndustry(trimmed, location, 3, env)
      .then((r) => r.domains)
      .catch(() => []);
    if (fallbackResults.length > 0) {
      const top = fallbackResults[0];
      resolved = {
        companyName: trimmed,
        webId: top.domain,
        logoUrl: `https://www.google.com/s2/favicons?domain=${encodeURIComponent(top.domain)}&sz=128`,
      };
    }
  }

  if (!resolved) {
    throw new Error(
      `Could not resolve a website domain for "${trimmed}". Try entering the company's domain (e.g., zoho.com).`
    );
  }

  await setCachedValue(cacheKey, resolved, 14400);
  return resolved;
}
