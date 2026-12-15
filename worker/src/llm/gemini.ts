import { GoogleGenAI, Schema, Type } from '@google/genai';
import {
  AlignmentVerdict,
  CompanyCardData,
  DiscoveredDomain,
  EmailSource,
  OfferProfile,
  OpportunityScoreBreakdown,
  OutreachDrafts,
  PriorityTier,
  ResolvedCompany,
  SalesFunnelStep,
  SearchLocation,
  SiteEvidence,
} from '../types';
import {
  SYSTEM_PROMPT,
  buildIcpBuilderPrompt,
  buildIndustryBatchPrompt,
  buildOutreachPrompt,
  buildSingleCompanyPrompt,
} from './prompts';

const MODEL_FALLBACK_ORDER = [
  'gemini-3.5-flash-lite',
  'gemini-3.1-flash-lite',
  'gemini-flash-lite-latest',
  'gemini-3.1-flash-lite-preview',
  'gemini-3.5-flash',
  'gemini-3.6-flash',
  'gemini-3.7-flash',
  'gemini-flash-latest',
  'gemini-3-flash-preview',
  'gemini-3.8-flash',
];

const modelCooldownUntil = new Map<string, number>();

async function generateJsonWithFallback(params: {
  apiKey: string;
  preferredModel: string;
  contents: string;
  systemInstruction?: string;
  responseSchema: Schema;
  temperature: number;
}): Promise<string> {
  const ai = new GoogleGenAI({ apiKey: params.apiKey });
  const now = Date.now();
  const allOrdered = [
    params.preferredModel,
    ...MODEL_FALLBACK_ORDER.filter((m) => m !== params.preferredModel),
  ];
  const available = allOrdered.filter((m) => (modelCooldownUntil.get(m) || 0) <= now);
  const candidates = (available.length > 0 ? available : allOrdered).slice(0, 4);

  let lastError: unknown = null;
  let sawQuotaLimit = false;

  for (const model of candidates) {
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      const response = await Promise.race([
        ai.models.generateContent({
          model,
          contents: params.contents,
          config: {
            systemInstruction: params.systemInstruction,
            responseMimeType: 'application/json',
            responseSchema: params.responseSchema,
            temperature: params.temperature,
          },
        }),
        new Promise<never>((_, reject) => {
          timer = setTimeout(() => reject(new Error(`503 timeout waiting for ${model}`)), 14000);
        }),
      ]);
      if (timer) clearTimeout(timer);
      if (response.text) {
        return response.text;
      }
    } catch (err) {
      if (timer) clearTimeout(timer);
      lastError = err;
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.includes('429') || msg.includes('RESOURCE_EXHAUSTED') || msg.includes('Quota exceeded')) {
        sawQuotaLimit = true;
        const isDailyCap = /PerDay|limit:\s*20|free_tier_requests/i.test(msg);
        modelCooldownUntil.set(model, Date.now() + (isDailyCap ? 10 * 60 * 1000 : 45 * 1000));
      } else if (msg.includes('404') || msg.includes('NOT_FOUND')) {
        modelCooldownUntil.set(model, Date.now() + 60 * 60 * 1000);
      }
      const isRetryable =
        msg.includes('503') ||
        msg.includes('timeout') ||
        msg.includes('UNAVAILABLE') ||
        msg.includes('404') ||
        msg.includes('NOT_FOUND') ||
        msg.includes('429') ||
        msg.includes('RESOURCE_EXHAUSTED');
      if (!isRetryable) {
        throw err;
      }
    }
  }

  if (sawQuotaLimit) {
    throw new Error(
      'Gemini free-tier request limit reached temporarily across fallback models. Please wait a minute or try again shortly.'
    );
  }

  throw lastError instanceof Error
    ? lastError
    : new Error('All Gemini models failed to respond');
}

const ICP_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    productName: { type: Type.STRING },
    whatWeSell: { type: Type.STRING },
    problemsSolved: { type: Type.STRING },
    idealCustomer: { type: Type.STRING },
    targetIndustries: { type: Type.ARRAY, items: { type: Type.STRING } },
    targetGeography: { type: Type.ARRAY, items: { type: Type.STRING } },
    companySizeRange: { type: Type.STRING },
    targetBuyerRoles: { type: Type.ARRAY, items: { type: Type.STRING } },
    buyingSignalsToWatch: { type: Type.ARRAY, items: { type: Type.STRING } },
    exclusions: { type: Type.ARRAY, items: { type: Type.STRING } },
  },
  required: [
    'productName',
    'whatWeSell',
    'problemsSolved',
    'idealCustomer',
    'targetIndustries',
    'targetGeography',
    'companySizeRange',
    'targetBuyerRoles',
    'buyingSignalsToWatch',
    'exclusions',
  ],
};

export async function generateIcpFromDescription(params: {
  apiKey: string;
  model: string;
  rawBusinessDescription: string;
  clientSite?: SiteEvidence;
}): Promise<OfferProfile> {
  const text = await generateJsonWithFallback({
    apiKey: params.apiKey,
    preferredModel: params.model,
    contents: buildIcpBuilderPrompt(params.rawBusinessDescription, params.clientSite),
    responseSchema: ICP_SCHEMA,
    temperature: 0.25,
  });

  const parsed = JSON.parse(text) as OfferProfile;
  return {
    ...parsed,
    rawBusinessDescription:
      params.rawBusinessDescription.trim() || params.clientSite?.websiteUrl || '',
    feedbackSummary: [],
  };
}

const OUTREACH_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    emailSubject: { type: Type.STRING },
    emailBody: { type: Type.STRING },
    linkedinMessage: { type: Type.STRING },
    callScript: { type: Type.STRING },
    factsUsed: { type: Type.ARRAY, items: { type: Type.STRING } },
  },
  required: ['emailSubject', 'emailBody', 'linkedinMessage', 'callScript', 'factsUsed'],
};

export async function generateOutreachDrafts(params: {
  apiKey: string;
  model: string;
  card: CompanyCardData;
  offerProfile: OfferProfile;
  customInstruction?: string;
  senderName?: string;
  senderEmail?: string;
}): Promise<OutreachDrafts> {
  const text = await generateJsonWithFallback({
    apiKey: params.apiKey,
    preferredModel: params.model,
    contents: buildOutreachPrompt(
      params.card,
      params.offerProfile,
      params.customInstruction,
      params.senderName,
      params.senderEmail
    ),
    responseSchema: OUTREACH_SCHEMA,
    temperature: 0.35,
  });

  return JSON.parse(text) as OutreachDrafts;
}

const DISCOVERY_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    companies: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          companyName: { type: Type.STRING },
          domain: { type: Type.STRING },
          snippet: { type: Type.STRING },
          searchPage: { type: Type.NUMBER },
        },
        required: ['companyName', 'domain', 'snippet', 'searchPage'],
      },
    },
  },
  required: ['companies'],
};

export async function discoverDomainsViaGemini(params: {
  apiKey: string;
  query: string;
  location?: SearchLocation;
  limit: number;
}): Promise<DiscoveredDomain[]> {
  const loc = [params.location?.city?.trim(), params.location?.country?.trim()]
    .filter(Boolean)
    .join(', ');

  const prompt = `Find ${params.limit} real, active companies matching this query:
Query: "${params.query}"
${loc ? `Target Location: ${loc}` : 'Target Location: Global'}

Requirements:
1. Return ONLY real companies with their official root domain (e.g., "bluetokaicoffee.com", "zoho.com") — NO social media, NO Wikipedia, NO directories (no crunchbase/g2/justdial/linkedin).
2. Group them into 3 tiers matching search result pages (1, 2, 3).
3. Include a 1-sentence snippet describing what each company does.`;

  const text = await generateJsonWithFallback({
    apiKey: params.apiKey,
    preferredModel: 'gemini-3.5-flash-lite',
    contents: prompt,
    responseSchema: DISCOVERY_SCHEMA,
    temperature: 0.2,
  });

  const parsed = JSON.parse(text) as {
    companies?: Array<{
      companyName: string;
      domain: string;
      snippet: string;
      searchPage: number;
    }>;
  };

  const seen = new Set<string>();
  const results: DiscoveredDomain[] = [];

  for (const item of parsed.companies || []) {
    const cleanDomain = (item.domain || '')
      .trim()
      .toLowerCase()
      .replace(/^https?:\/\//, '')
      .replace(/^www\./, '')
      .split('/')[0];
    if (!cleanDomain || !cleanDomain.includes('.') || seen.has(cleanDomain)) continue;
    seen.add(cleanDomain);
    results.push({
      domain: cleanDomain,
      title: item.companyName || cleanDomain,
      snippet: item.snippet || '',
      searchPage: [1, 2, 3].includes(item.searchPage) ? item.searchPage : 1,
      discoverySource: 'ai_verified_web',
    });
    if (results.length >= params.limit) break;
  }

  return results;
}

const COMPANY_CARD_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    companyName: { type: Type.STRING },
    webId: { type: Type.STRING },
    websiteUrl: { type: Type.STRING },
    industry: { type: Type.STRING },
    category: { type: Type.STRING },
    isRelevantToIndustry: { type: Type.BOOLEAN },
    isInTargetCity: { type: Type.BOOLEAN },
    summary: { type: Type.STRING },
    stats: {
      type: Type.OBJECT,
      properties: {
        foundedYear: { type: Type.STRING, nullable: true },
        employeeCount: { type: Type.STRING },
        headquarters: { type: Type.STRING },
        fundingOrStage: { type: Type.STRING },
        marketStanding: { type: Type.STRING },
      },
      required: [
        'foundedYear',
        'employeeCount',
        'headquarters',
        'fundingOrStage',
        'marketStanding',
      ],
    },
    observedFacts: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          fact: { type: Type.STRING },
          category: {
            type: Type.STRING,
            enum: ['product', 'hiring', 'expansion', 'news', 'tech'],
          },
          sourceUrl: { type: Type.STRING },
          observedAt: { type: Type.STRING },
        },
        required: ['fact', 'category', 'sourceUrl', 'observedAt'],
      },
    },
    buyingSignals: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
    },
    inferredNeedsAndHypotheses: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
    },
    founderAndLeadership: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          name: { type: Type.STRING },
          role: { type: Type.STRING },
          department: { type: Type.STRING },
          priorityRank: { type: Type.STRING, enum: ['primary', 'secondary'] },
          whySelected: { type: Type.STRING },
          email: { type: Type.STRING, nullable: true },
          emailSource: {
            type: Type.STRING,
            enum: ['site_public', 'provider_enriched', 'verified', 'pattern_guess', 'not_found'],
          },
          phone: { type: Type.STRING, nullable: true },
          phoneSource: {
            type: Type.STRING,
            enum: ['maps_verified', 'site_public', 'not_found'],
          },
          associationConfidence: { type: Type.STRING, enum: ['high', 'medium', 'low'] },
          linkedinUrl: { type: Type.STRING, nullable: true },
        },
        required: [
          'name',
          'role',
          'department',
          'priorityRank',
          'whySelected',
          'email',
          'emailSource',
          'phone',
          'phoneSource',
          'associationConfidence',
          'linkedinUrl',
        ],
      },
    },
    socialsAndContact: {
      type: Type.OBJECT,
      properties: {
        generalEmail: { type: Type.STRING, nullable: true },
        phoneNumber: { type: Type.STRING, nullable: true },
        phoneNumbers: { type: Type.ARRAY, items: { type: Type.STRING } },
        companyLinkedin: { type: Type.STRING, nullable: true },
        instagramUrl: { type: Type.STRING, nullable: true },
      },
      required: ['generalEmail', 'phoneNumber', 'phoneNumbers', 'companyLinkedin', 'instagramUrl'],
    },
    strategyAndAlignment: {
      type: Type.OBJECT,
      properties: {
        currentIdeasAndFocus: { type: Type.ARRAY, items: { type: Type.STRING } },
        likelyRequirements: { type: Type.ARRAY, items: { type: Type.STRING } },
        alignmentVerdict: {
          type: Type.STRING,
          enum: ['Strong Fit', 'Moderate Fit', 'Low Fit'],
        },
        alignmentScore: { type: Type.NUMBER },
        scoreBreakdown: {
          type: Type.OBJECT,
          properties: {
            industryMatch: { type: Type.NUMBER },
            companySizeFit: { type: Type.NUMBER },
            evidenceOfProblem: { type: Type.NUMBER },
            decisionMakerMatch: { type: Type.NUMBER },
            contactDataQuality: { type: Type.NUMBER },
            recentBuyingSignal: { type: Type.NUMBER },
            onlineRelevance: { type: Type.NUMBER },
          },
          required: [
            'industryMatch',
            'companySizeFit',
            'evidenceOfProblem',
            'decisionMakerMatch',
            'contactDataQuality',
            'recentBuyingSignal',
            'onlineRelevance',
          ],
        },
        whyWeAlign: { type: Type.ARRAY, items: { type: Type.STRING } },
        potentialBlockers: { type: Type.ARRAY, items: { type: Type.STRING } },
        suggestedPitch: { type: Type.STRING },
        salesFunnel: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              stepNumber: { type: Type.NUMBER },
              stageName: { type: Type.STRING },
              goal: { type: Type.STRING },
              actionPlan: { type: Type.STRING },
              channel: { type: Type.STRING },
              targetRole: { type: Type.STRING },
            },
            required: ['stepNumber', 'stageName', 'goal', 'actionPlan', 'channel', 'targetRole'],
          },
        },
      },
      required: [
        'currentIdeasAndFocus',
        'likelyRequirements',
        'alignmentVerdict',
        'alignmentScore',
        'scoreBreakdown',
        'whyWeAlign',
        'potentialBlockers',
        'suggestedPitch',
        'salesFunnel',
      ],
    },
  },
  required: [
    'companyName',
    'webId',
    'websiteUrl',
    'industry',
    'category',
    'isRelevantToIndustry',
    'isInTargetCity',
    'summary',
    'stats',
    'observedFacts',
    'buyingSignals',
    'inferredNeedsAndHypotheses',
    'founderAndLeadership',
    'socialsAndContact',
    'strategyAndAlignment',
  ],
};

const INDUSTRY_BATCH_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    cards: {
      type: Type.ARRAY,
      items: COMPANY_CARD_SCHEMA,
    },
  },
  required: ['cards'],
};

type RawCompanyCard = Omit<
  CompanyCardData,
  'id' | 'logoUrl' | 'pipelineStatus' | 'notes' | 'scrapeMeta' | 'outreachDrafts'
> & { isRelevantToIndustry?: boolean; isInTargetCity?: boolean };

function clamp(val: number, min: number, max: number): number {
  if (Number.isNaN(val)) return min;
  return Math.max(min, Math.min(max, Math.round(val)));
}

function normalizeVerdict(score: number): AlignmentVerdict {
  if (score >= 72) return 'Strong Fit';
  if (score >= 45) return 'Moderate Fit';
  return 'Low Fit';
}

function normalizePriorityTier(score: number): PriorityTier {
  if (score >= 72) return 'High';
  if (score >= 45) return 'Medium';
  return 'Low';
}

function normalizeEmailSource(source: string, email: string | null): EmailSource {
  if (!email) return 'not_found';
  if (
    source === 'site_public' ||
    source === 'provider_enriched' ||
    source === 'verified' ||
    source === 'pattern_guess' ||
    source === 'not_found'
  ) {
    return source;
  }
  return 'pattern_guess';
}

function normalizeBreakdown(
  raw: Partial<OpportunityScoreBreakdown> | undefined,
  fallbackTotal: number
): { breakdown: OpportunityScoreBreakdown; total: number } {
  if (raw) {
    const breakdown: OpportunityScoreBreakdown = {
      industryMatch: clamp(Number(raw.industryMatch ?? 10), 0, 20),
      companySizeFit: clamp(Number(raw.companySizeFit ?? 5), 0, 10),
      evidenceOfProblem: clamp(Number(raw.evidenceOfProblem ?? 12), 0, 25),
      decisionMakerMatch: clamp(Number(raw.decisionMakerMatch ?? 7), 0, 15),
      contactDataQuality: clamp(Number(raw.contactDataQuality ?? 5), 0, 10),
      recentBuyingSignal: clamp(Number(raw.recentBuyingSignal ?? 7), 0, 15),
      onlineRelevance: clamp(Number(raw.onlineRelevance ?? 3), 0, 5),
    };
    const total =
      breakdown.industryMatch +
      breakdown.companySizeFit +
      breakdown.evidenceOfProblem +
      breakdown.decisionMakerMatch +
      breakdown.contactDataQuality +
      breakdown.recentBuyingSignal +
      breakdown.onlineRelevance;
    return { breakdown, total };
  }

  const ratio = clamp(fallbackTotal, 0, 100) / 100;
  const breakdown: OpportunityScoreBreakdown = {
    industryMatch: Math.round(20 * ratio),
    companySizeFit: Math.round(10 * ratio),
    evidenceOfProblem: Math.round(25 * ratio),
    decisionMakerMatch: Math.round(15 * ratio),
    contactDataQuality: Math.round(10 * ratio),
    recentBuyingSignal: Math.round(15 * ratio),
    onlineRelevance: Math.round(5 * ratio),
  };
  const total =
    breakdown.industryMatch +
    breakdown.companySizeFit +
    breakdown.evidenceOfProblem +
    breakdown.decisionMakerMatch +
    breakdown.contactDataQuality +
    breakdown.recentBuyingSignal +
    breakdown.onlineRelevance;
  return { breakdown, total };
}

function hydrateCard(
  raw: RawCompanyCard,
  fallbackDomain: string,
  evidence: SiteEvidence,
  logoUrl: string | null,
  extraMeta?: { searchPage?: number; discoverySource?: string; phone?: string }
): CompanyCardData {
  const webId = (raw.webId || fallbackDomain).toLowerCase().replace(/^www\./, '');
  const { breakdown, total } = normalizeBreakdown(
    raw.strategyAndAlignment?.scoreBreakdown,
    raw.strategyAndAlignment?.alignmentScore ?? 50
  );
  const publicEmailSet = new Set(evidence.publicEmails.map((e) => e.toLowerCase()));
  const mergedPhones = Array.from(
    new Set(
      [
        extraMeta?.phone,
        raw.socialsAndContact?.phoneNumber,
        ...(raw.socialsAndContact?.phoneNumbers || []),
        ...evidence.publicPhones,
      ]
        .map((p) => (p || '').trim())
        .filter(Boolean)
    )
  ).slice(0, 6);

  const leadership = (raw.founderAndLeadership || [])
    .filter((person) => {
      const name = (person.name || '').trim();
      if (!name) return false;
      return !/\b(management|admin|support|team|helpdesk|office)\b/i.test(name);
    })
    .map((person, idx) => {
      const email = person.email ? person.email.trim() : null;
      const isActuallyPublic = email ? publicEmailSet.has(email.toLowerCase()) : false;
      const source: EmailSource = isActuallyPublic
        ? 'site_public'
        : normalizeEmailSource(person.emailSource, email);
      const rawLi = person.linkedinUrl || null;
      const cleanLi = rawLi && rawLi.includes('linkedin.com/in/') ? rawLi : null;
      const phone = person.phone ? person.phone.trim() : null;
      const phoneSource: 'maps_verified' | 'site_public' | 'not_found' = phone
        ? person.phoneSource === 'maps_verified'
          ? 'maps_verified'
          : 'site_public'
        : 'not_found';

      return {
        name: person.name.trim(),
        role: person.role || 'Executive',
        department: person.department || 'Executive',
        priorityRank:
          person.priorityRank === 'primary' || person.priorityRank === 'secondary'
            ? person.priorityRank
            : idx === 0
              ? 'primary'
              : 'secondary',
        whySelected: person.whySelected || 'Key leadership decision-maker',
        email,
        emailSource: source,
        phone,
        phoneSource,
        verificationSource: isActuallyPublic ? evidence.websiteUrl : null,
        verifiedAt: isActuallyPublic ? evidence.observedAt : null,
        associationConfidence:
          person.associationConfidence === 'high' ||
          person.associationConfidence === 'medium' ||
          person.associationConfidence === 'low'
            ? person.associationConfidence
            : cleanLi || isActuallyPublic
              ? 'high'
              : 'medium',
        linkedinUrl: cleanLi,
      };
    });

  const normalizedFunnel: SalesFunnelStep[] = (raw.strategyAndAlignment?.salesFunnel || [])
    .slice(0, 7)
    .map((step, idx) => ({
      stepNumber: Number(step.stepNumber) || idx + 1,
      stageName: step.stageName || `Step ${idx + 1}`,
      goal: step.goal || '',
      actionPlan: step.actionPlan || '',
      channel: step.channel || 'Email / Phone',
      targetRole: step.targetRole || leadership[0]?.role || 'Decision-Maker',
    }))
    .sort((a, b) => a.stepNumber - b.stepNumber);

  const socialLinksFound =
    evidence.companyLinkedinUrls.length +
    evidence.peopleLinkedinUrls.length +
    evidence.instagramUrls.length;

  return {
    id: webId,
    companyName: raw.companyName || webId,
    webId,
    websiteUrl: evidence.websiteUrl || raw.websiteUrl || `https://${webId}`,
    logoUrl:
      logoUrl ||
      `https://www.google.com/s2/favicons?domain=${encodeURIComponent(webId)}&sz=128`,
    industry: raw.industry || 'General Business',
    category: raw.category || raw.industry || 'General',
    summary: raw.summary || '',
    stats: {
      foundedYear: raw.stats?.foundedYear ?? null,
      employeeCount: raw.stats?.employeeCount || 'Unknown',
      headquarters: raw.stats?.headquarters || 'Unknown',
      fundingOrStage: raw.stats?.fundingOrStage || 'Unknown',
      marketStanding: raw.stats?.marketStanding || 'Emerging / Private',
    },
    observedFacts: (raw.observedFacts || []).slice(0, 6).map((f) => ({
      fact: f.fact,
      category: f.category || 'product',
      sourceUrl: f.sourceUrl || evidence.websiteUrl,
      observedAt: f.observedAt || evidence.observedAt,
    })),
    buyingSignals: (raw.buyingSignals || []).slice(0, 5),
    inferredNeedsAndHypotheses: (raw.inferredNeedsAndHypotheses || []).slice(0, 5),
    founderAndLeadership: leadership,
    socialsAndContact: {
      generalEmail: raw.socialsAndContact?.generalEmail || evidence.publicEmails[0] || null,
      phoneNumber: mergedPhones[0] || null,
      phoneNumbers: mergedPhones,
      companyLinkedin:
        raw.socialsAndContact?.companyLinkedin || evidence.companyLinkedinUrls[0] || null,
      instagramUrl:
        raw.socialsAndContact?.instagramUrl || evidence.instagramUrls[0] || null,
    },
    strategyAndAlignment: {
      currentIdeasAndFocus: raw.strategyAndAlignment?.currentIdeasAndFocus || [],
      likelyRequirements: raw.strategyAndAlignment?.likelyRequirements || [],
      alignmentVerdict: normalizeVerdict(total),
      alignmentScore: total,
      priorityTier: normalizePriorityTier(total),
      scoreBreakdown: breakdown,
      whyWeAlign: raw.strategyAndAlignment?.whyWeAlign || [],
      potentialBlockers: raw.strategyAndAlignment?.potentialBlockers || [],
      suggestedPitch: raw.strategyAndAlignment?.suggestedPitch || '',
      salesFunnel: normalizedFunnel,
    },
    outreachDrafts: null,
    scrapeMeta: {
      pagesFetched: evidence.pagesFetched.length,
      emailsFound: evidence.publicEmails.length,
      socialLinksFound,
      fromCache: evidence.fromCache,
      durationMs: evidence.durationMs,
      searchPage: extraMeta?.searchPage,
      discoverySource: extraMeta?.discoverySource,
    },
    pipelineStatus: 'Discovered',
    feedbackLabels: [],
    nextAction: '',
    notes: '',
  };
}

export async function analyzeSingleCompany(params: {
  apiKey: string;
  model: string;
  resolved: ResolvedCompany;
  site: SiteEvidence;
  offerProfile: OfferProfile;
  location?: SearchLocation;
  senderName?: string;
  senderEmail?: string;
}): Promise<CompanyCardData> {
  const prompt = buildSingleCompanyPrompt(
    params.resolved,
    params.site,
    params.offerProfile,
    params.location
  );

  const text = await generateJsonWithFallback({
    apiKey: params.apiKey,
    preferredModel: params.model,
    contents: prompt,
    systemInstruction: SYSTEM_PROMPT,
    responseSchema: COMPANY_CARD_SCHEMA,
    temperature: 0.2,
  });

  const parsed = JSON.parse(text) as RawCompanyCard;
  const card = hydrateCard(parsed, params.resolved.webId, params.site, params.resolved.logoUrl);

  try {
    card.outreachDrafts = await generateOutreachDrafts({
      apiKey: params.apiKey,
      model: params.model,
      card,
      offerProfile: params.offerProfile,
      senderName: params.senderName,
      senderEmail: params.senderEmail,
    });
  } catch {
    card.outreachDrafts = null;
  }

  return card;
}

export async function analyzeIndustryBatch(params: {
  apiKey: string;
  model: string;
  industryQuery: string;
  items: Array<{
    domain: string;
    title: string;
    snippet: string;
    searchPage: number;
    discoverySource: string;
    address?: string;
    phone?: string;
    site: SiteEvidence;
  }>;
  offerProfile: OfferProfile;
  location?: SearchLocation;
}): Promise<CompanyCardData[]> {
  const prompt = buildIndustryBatchPrompt(
    params.industryQuery,
    params.items,
    params.offerProfile,
    params.location
  );

  const text = await generateJsonWithFallback({
    apiKey: params.apiKey,
    preferredModel: params.model,
    contents: prompt,
    systemInstruction: SYSTEM_PROMPT,
    responseSchema: INDUSTRY_BATCH_SCHEMA,
    temperature: 0.25,
  });

  const parsed = JSON.parse(text) as { cards?: RawCompanyCard[] };
  const rawCards = parsed.cards || [];

  const itemByDomain = new Map(params.items.map((item) => [item.domain, item]));

  const targetCity = (params.location?.city || '').trim().toLowerCase();
  const targetCountry = (params.location?.country || '').trim().toLowerCase();
  const enforceStrictCity = Boolean(targetCity) && params.location?.strictCity !== false;
  const isIndiaSearch =
    targetCountry === 'india' ||
    targetCountry === 'in' ||
    targetCity === 'coimbatore';

  return rawCards
    .filter((raw) => raw.isRelevantToIndustry !== false)
    .filter((raw) => {
      if (!enforceStrictCity) return true;
      if (raw.isInTargetCity === false) return false;
      const hq = (raw.stats?.headquarters || '').toLowerCase();
      if (
        isIndiaSearch &&
        /\b(uae|united arab emirates|dubai|abu dhabi|sharjah|qatar|doha|saudi|oman|singapore|usa|united states|uk|london|germany|australia|canada)\b/i.test(
          hq
        )
      ) {
        return false;
      }
      return true;
    })
    .map((raw, idx) => {
      const fallbackItem = params.items[idx] || params.items[0];
      const matchedDomain =
        raw.webId && itemByDomain.has(raw.webId.toLowerCase())
          ? raw.webId.toLowerCase()
          : fallbackItem.domain;
      const matchedItem = itemByDomain.get(matchedDomain) || fallbackItem;
      return hydrateCard(
        raw,
        matchedDomain,
        matchedItem.site,
        `https://www.google.com/s2/favicons?domain=${encodeURIComponent(matchedDomain)}&sz=128`,
        {
          searchPage: matchedItem.searchPage,
          discoverySource: matchedItem.discoverySource,
          phone: matchedItem.phone,
        }
      );
    });
}
