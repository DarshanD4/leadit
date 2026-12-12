import {
  CompanyCardData,
  OfferProfile,
  OutreachDrafts,
  ScrapeProgressSummary,
  SearchLocation,
} from './types';

const API_BASE = (import.meta.env.VITE_WORKER_API_URL || 'http://localhost:8787').replace(
  /\/$/,
  ''
);

interface StreamCallbacks {
  onProgress?: (summary: ScrapeProgressSummary) => void;
  onCard?: (card: CompanyCardData, summary: ScrapeProgressSummary) => void;
}

type StreamEvent =
  | { type: 'progress'; summary: ScrapeProgressSummary }
  | { type: 'card'; card: CompanyCardData; summary: ScrapeProgressSummary }
  | { type: 'done'; summary: ScrapeProgressSummary }
  | { type: 'error'; error: string };

async function postJson<T>(path: string, payload: unknown, idToken: string): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${idToken}`,
    },
    body: JSON.stringify(payload),
  });
  const data = (await res.json().catch(() => ({}))) as { error?: string } & T;
  if (!res.ok) {
    throw new Error(data.error || `Request failed with status ${res.status}`);
  }
  return data;
}

async function streamWorker(
  path: string,
  payload: unknown,
  idToken: string,
  callbacks: StreamCallbacks
): Promise<{ cards: CompanyCardData[]; summary: ScrapeProgressSummary | null }> {
  const res = await fetch(`${API_BASE}${path}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/x-ndjson',
      Authorization: `Bearer ${idToken}`,
    },
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    const errData = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(errData.error || `Request failed with status ${res.status}`);
  }

  const contentType = res.headers.get('content-type') || '';
  if (!contentType.includes('ndjson') || !res.body) {
    const data = (await res.json()) as { card?: CompanyCardData; cards?: CompanyCardData[] };
    const cards = data.card ? [data.card] : data.cards || [];
    for (const c of cards) {
      callbacks.onCard?.(c, {
        stage: 'done',
        domainsFound: cards.length,
        sitesScraped: cards.length,
        pagesScraped: cards.reduce((acc, item) => acc + (item.scrapeMeta?.pagesFetched || 0), 0),
        emailsFound: cards.reduce((acc, item) => acc + (item.scrapeMeta?.emailsFound || 0), 0),
        socialsFound: cards.reduce(
          (acc, item) => acc + (item.scrapeMeta?.socialLinksFound || 0),
          0
        ),
        cardsReady: cards.length,
        cacheHits: 0,
        elapsedMs: 0,
      });
    }
    return { cards, summary: null };
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  const cards: CompanyCardData[] = [];
  let lastSummary: ScrapeProgressSummary | null = null;

  const processLine = (line: string) => {
    const trimmed = line.trim();
    if (!trimmed) return;
    const event = JSON.parse(trimmed) as StreamEvent;

    if (event.type === 'error') {
      throw new Error(event.error);
    }
    if (event.type === 'progress') {
      lastSummary = event.summary;
      callbacks.onProgress?.(event.summary);
      return;
    }
    if (event.type === 'card') {
      cards.push(event.card);
      lastSummary = event.summary;
      callbacks.onProgress?.(event.summary);
      callbacks.onCard?.(event.card, event.summary);
      return;
    }
    if (event.type === 'done') {
      lastSummary = event.summary;
      callbacks.onProgress?.(event.summary);
    }
  };

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split('\n');
    buffer = lines.pop() || '';
    for (const line of lines) {
      processLine(line);
    }
  }

  if (buffer.trim()) {
    processLine(buffer);
  }

  return { cards, summary: lastSummary };
}

export async function generateIcpFromBusiness(
  rawBusinessDescription: string,
  idToken: string,
  clientUrl?: string
): Promise<OfferProfile> {
  const res = await postJson<{ icp: OfferProfile }>(
    '/api/icp',
    { rawBusinessDescription, clientUrl },
    idToken
  );
  return res.icp;
}

export async function generateOutreach(
  card: CompanyCardData,
  offerProfile: OfferProfile,
  idToken: string,
  customInstruction?: string,
  senderName?: string,
  senderEmail?: string
): Promise<OutreachDrafts> {
  const res = await postJson<{ drafts: OutreachDrafts }>(
    '/api/outreach',
    { card, offerProfile, customInstruction, senderName, senderEmail },
    idToken
  );
  return res.drafts;
}

export async function analyzeSingleCompany(
  query: string,
  location: SearchLocation,
  offerProfile: OfferProfile,
  idToken: string,
  callbacks: StreamCallbacks = {},
  sender?: { senderName?: string; senderEmail?: string }
): Promise<CompanyCardData> {
  const { cards } = await streamWorker(
    '/api/company',
    {
      query,
      location,
      offerProfile,
      senderName: sender?.senderName,
      senderEmail: sender?.senderEmail,
    },
    idToken,
    callbacks
  );
  if (!cards[0]) {
    throw new Error('No company card returned');
  }
  return cards[0];
}

export async function discoverIndustry(
  industryQuery: string,
  location: SearchLocation,
  offerProfile: OfferProfile,
  idToken: string,
  callbacks: StreamCallbacks = {}
): Promise<CompanyCardData[]> {
  const { cards } = await streamWorker(
    '/api/industry',
    { industryQuery, location, offerProfile },
    idToken,
    callbacks
  );
  return cards;
}
