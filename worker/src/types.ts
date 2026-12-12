export interface Env {
  GEMINI_API_KEY: string;
  FIREBASE_PROJECT_ID: string;
  ALLOWED_ORIGIN: string;
  GEMINI_SINGLE_MODEL?: string;
  GEMINI_BATCH_MODEL?: string;
  TAVILY_API_KEY?: string;
  GOOGLE_CSE_API_KEY?: string;
  GOOGLE_CSE_CX?: string;
  SERPER_API_KEY?: string;
}

export interface SearchLocation {
  city?: string;
  country?: string;
  strictCity?: boolean;
}

export interface OfferProfile {
  rawBusinessDescription?: string;
  productName: string;
  whatWeSell: string;
  problemsSolved: string;
  idealCustomer: string;
  targetIndustries?: string[];
  targetGeography?: string[];
  companySizeRange?: string;
  targetBuyerRoles?: string[];
  buyingSignalsToWatch?: string[];
  exclusions?: string[];
  feedbackSummary?: string[];
}

export type EmailSource =
  | 'site_public'
  | 'provider_enriched'
  | 'verified'
  | 'pattern_guess'
  | 'not_found';

export type AlignmentVerdict = 'Strong Fit' | 'Moderate Fit' | 'Low Fit';
export type PriorityTier = 'High' | 'Medium' | 'Low';

export type PipelineStatus =
  | 'Discovered'
  | 'Qualified'
  | 'Contacted'
  | 'Replied'
  | 'Meeting'
  | 'Customer'
  | 'Lost'
  | 'new'
  | 'contacted'
  | 'replied'
  | 'won'
  | 'lost';

export interface ObservedFact {
  fact: string;
  category: 'product' | 'hiring' | 'expansion' | 'news' | 'tech';
  sourceUrl: string;
  observedAt: string;
}

export interface FounderLeader {
  name: string;
  role: string;
  department?: string;
  priorityRank?: 'primary' | 'secondary';
  whySelected?: string;
  email: string | null;
  emailSource: EmailSource;
  phone?: string | null;
  phoneSource?: 'maps_verified' | 'site_public' | 'not_found';
  verificationSource?: string | null;
  verifiedAt?: string | null;
  associationConfidence?: 'high' | 'medium' | 'low';
  linkedinUrl: string | null;
}

export interface SalesFunnelStep {
  stepNumber: number;
  stageName: string;
  goal: string;
  actionPlan: string;
  channel: string;
  targetRole: string;
}

export interface OpportunityScoreBreakdown {
  industryMatch: number; // 0-20
  companySizeFit: number; // 0-10
  evidenceOfProblem: number; // 0-25
  decisionMakerMatch: number; // 0-15
  contactDataQuality: number; // 0-10
  recentBuyingSignal: number; // 0-15
  onlineRelevance: number; // 0-5
}

export interface OutreachDrafts {
  emailSubject: string;
  emailBody: string;
  linkedinMessage: string;
  callScript: string;
  factsUsed: string[];
}

export interface ScrapeMeta {
  pagesFetched: number;
  emailsFound: number;
  socialLinksFound: number;
  fromCache: boolean;
  durationMs: number;
  searchPage?: number;
  discoverySource?: string;
}

export interface CompanyCardData {
  id: string;
  companyName: string;
  webId: string;
  websiteUrl: string;
  logoUrl: string | null;
  industry: string;
  category: string;
  summary: string;
  stats: {
    foundedYear: string | null;
    employeeCount: string;
    headquarters: string;
    fundingOrStage: string;
    marketStanding: string;
  };
  observedFacts?: ObservedFact[];
  buyingSignals?: string[];
  inferredNeedsAndHypotheses?: string[];
  founderAndLeadership: FounderLeader[];
  socialsAndContact: {
    generalEmail: string | null;
    phoneNumber?: string | null;
    phoneNumbers?: string[];
    companyLinkedin: string | null;
    instagramUrl: string | null;
  };
  strategyAndAlignment: {
    currentIdeasAndFocus: string[];
    likelyRequirements: string[];
    alignmentVerdict: AlignmentVerdict;
    alignmentScore: number;
    priorityTier?: PriorityTier;
    scoreBreakdown?: OpportunityScoreBreakdown;
    whyWeAlign: string[];
    potentialBlockers: string[];
    suggestedPitch: string;
    salesFunnel?: SalesFunnelStep[];
  };
  outreachDrafts?: OutreachDrafts | null;
  scrapeMeta?: ScrapeMeta;
  pipelineStatus: PipelineStatus;
  feedbackLabels?: string[];
  nextAction?: string;
  notes: string;
}

export interface ResolvedCompany {
  companyName: string;
  webId: string;
  logoUrl: string | null;
}

export interface SiteEvidence {
  domain: string;
  websiteUrl: string;
  title: string;
  description: string;
  jsonLdSummary: string;
  publicEmails: string[];
  publicPhones: string[];
  companyLinkedinUrls: string[];
  peopleLinkedinUrls: string[];
  instagramUrls: string[];
  cleanText: string;
  pagesFetched: string[];
  fetchedPageUrls: string[];
  observedAt: string;
  fromCache: boolean;
  durationMs: number;
}

export interface DiscoveredDomain {
  domain: string;
  title: string;
  snippet: string;
  searchPage: number;
  discoverySource: string;
  address?: string;
  phone?: string;
}

export interface ScrapeProgressSummary {
  stage: 'discovering' | 'scraping' | 'analyzing' | 'done';
  domainsFound: number;
  sitesScraped: number;
  pagesScraped: number;
  emailsFound: number;
  phonesFound?: number;
  socialsFound: number;
  cardsReady: number;
  cacheHits: number;
  elapsedMs: number;
  activeLabel?: string;
}
