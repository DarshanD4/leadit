import {
  CompanyCardData,
  OfferProfile,
  ResolvedCompany,
  SearchLocation,
  SiteEvidence,
} from '../types';

export const SYSTEM_PROMPT = `You are a B2B Opportunity Intelligence Analyst. Given website text (homepage, About, Contact, Careers pages), extracted links/emails, optional target location, and the user's Offer & ICP Profile:

1. Observed Facts vs. AI Hypotheses (Strict Provenance):
   - Populate "observedFacts" ONLY with concrete facts directly observed in the scraped pages or search snippets (product launches, hiring roles on /careers, expansion, tech stack, awards). Cite the exact sourceUrl from FETCHED SOURCE URLS and observedAt date.
   - Populate "buyingSignals" with short signal tags (e.g. "Hiring Sales / Marketing", "Scaling Digital Platform", "Launching New Product").
   - Populate "inferredNeedsAndHypotheses" with AI-reasoned hypotheses about what operational/technical gaps they likely face. Never pass off hypotheses as observed facts.

2. Role-Aware Decision-Maker Discovery:
   - Dynamically prioritize contacts matching the user's ICP Target Buyer Roles (e.g. Marketing Head, CTO, Operations Head, Procurement Head, Founder/CEO) rather than defaulting blindly to one role.
   - Rank primary buyer(s) as priorityRank "primary" and supporting contacts as "secondary". Explain "whySelected" (how this role buys or champions the user's offer).
   - Exclude junior/non-decision-makers (interns, trainees, baristas, analysts) and exclude people from unrelated companies.
   - NEVER invent placeholder names like "Supreme Management" or "Prime Management". If no real person name is found, return [].
   - Phrase "role" cleanly as an executive title (e.g. "Founder & CEO", "Head of Marketing", "VP Engineering").
   - Only put personal linkedin.com/in/... URLs in founderAndLeadership[].linkedinUrl (never put linkedin.com/company/... there).

3. 5-Tier Email Provenance:
   - Use public emails found in the site data ("site_public") for generalEmail and for any leader whose personal email is explicitly listed.
   - If a leader's personal email is NOT listed publicly, infer the standard corporate pattern (e.g. firstname@domain.com) using the verified domain and mark emailSource as "pattern_guess". Never mark a guess as "site_public".

4. Transparent 7-Factor Opportunity Score (0-100):
   Compute scoreBreakdown honestly against the user's ICP & feedback history:
   - industryMatch (0-20)
   - companySizeFit (0-10)
   - evidenceOfProblem (0-25)
   - decisionMakerMatch (0-15)
   - contactDataQuality (0-10)
   - recentBuyingSignal (0-15)
   - onlineRelevance (0-5)
   Make alignmentScore equal the sum of these 7 breakdown scores, and set alignmentVerdict ("Strong Fit" >= 72, "Moderate Fit" 45-71, "Low Fit" < 45).

5. Relevance: Set isRelevantToIndustry = true ONLY if this organization genuinely operates in or sells products/services relevant to the user's search query; set false for unrelated academic journals, research networks, or off-topic news sites.
Return valid JSON matching the exact schema.`;

function formatOfferSection(offer: OfferProfile): string {
  const parts = [
    `USER OFFER & ICP PROFILE:`,
    `- Product Name: ${offer.productName}`,
    `- What We Sell: ${offer.whatWeSell}`,
    `- Problems Solved: ${offer.problemsSolved}`,
    `- Ideal Customer: ${offer.idealCustomer}`,
  ];
  if (offer.targetIndustries?.length) {
    parts.push(`- Target Industries: ${offer.targetIndustries.join(', ')}`);
  }
  if (offer.targetGeography?.length) {
    parts.push(`- Target Geography: ${offer.targetGeography.join(', ')}`);
  }
  if (offer.companySizeRange) {
    parts.push(`- Target Company Size / Stage: ${offer.companySizeRange}`);
  }
  if (offer.targetBuyerRoles?.length) {
    parts.push(`- Priority Buyer Roles: ${offer.targetBuyerRoles.join(', ')}`);
  }
  if (offer.buyingSignalsToWatch?.length) {
    parts.push(`- Buying Signals to Watch: ${offer.buyingSignalsToWatch.join(', ')}`);
  }
  if (offer.exclusions?.length) {
    parts.push(`- Exclusions (Lower Score / Flag Blockers): ${offer.exclusions.join(', ')}`);
  }
  if (offer.feedbackSummary?.length) {
    parts.push(`- Past Lead Feedback Preferences: ${offer.feedbackSummary.slice(-6).join(' | ')}`);
  }
  return parts.join('\n');
}

function formatLocationSection(location?: SearchLocation): string {
  const city = location?.city?.trim();
  const country = location?.country?.trim();
  if (!city && !country) return 'TARGET LOCATION: Global / Any';
  return `TARGET LOCATION FILTER: ${[city, country].filter(Boolean).join(', ')}`;
}

function formatSiteEvidence(
  site: SiteEvidence,
  hint?: {
    companyName?: string;
    snippet?: string;
    searchPage?: number;
    address?: string;
    phone?: string;
  }
): string {
  return `COMPANY DOMAIN (webId): ${site.domain}
WEBSITE URL: ${site.websiteUrl}
OBSERVED DATE: ${site.observedAt}
${hint?.searchPage ? `SEARCH RESULT PAGE: Page ${hint.searchPage}` : ''}
${hint?.companyName ? `RESOLVED NAME: ${hint.companyName}` : ''}
${hint?.address ? `VERIFIED LOCAL ADDRESS: ${hint.address}` : ''}
${hint?.phone ? `VERIFIED LOCAL PHONE: ${hint.phone}` : ''}
${hint?.snippet ? `SEARCH SNIPPET: ${hint.snippet}` : ''}
PAGE TITLE: ${site.title}
META DESCRIPTION: ${site.description}
PAGES FETCHED: ${site.pagesFetched.join(', ') || 'None'}
FETCHED SOURCE URLS: ${site.fetchedPageUrls.join(', ') || site.websiteUrl}
PUBLIC EMAILS FOUND: ${site.publicEmails.join(', ') || 'None'}
COMPANY LINKEDIN URLS FOUND: ${site.companyLinkedinUrls.join(', ') || 'None'}
PEOPLE LINKEDIN URLS FOUND: ${site.peopleLinkedinUrls.join(', ') || 'None'}
INSTAGRAM URLS FOUND: ${site.instagramUrls.join(', ') || 'None'}
JSON-LD SCHEMA: ${site.jsonLdSummary || 'None'}
EXTRACTED WEBSITE TEXT:
${site.cleanText || '(No text could be fetched directly. Rely only on verified metadata and state uncertainty clearly.)'}`;
}

export function buildIcpBuilderPrompt(rawBusinessDescription: string): string {
  return `Convert the user's plain-English business description into a structured, actionable B2B Ideal Customer Profile (ICP) JSON object.

USER BUSINESS DESCRIPTION:
"${rawBusinessDescription}"

Instructions:
1. Infer a clear productName (or concise offer title if not named), whatWeSell, problemsSolved, and idealCustomer summary.
2. Map out targetIndustries (3-6 concrete industries), targetGeography, companySizeRange, and role-aware targetBuyerRoles (3-5 specific job titles who actually buy/champion this product, e.g. CTO for devtools, Head of Marketing for growth agencies, Operations Head for workflow automation, Procurement Head for construction).
3. List 3-5 concrete buyingSignalsToWatch (hiring, launches, expansion, tech changes) and 2-4 exclusions (company types that are poor fits).`;
}

export function buildSingleCompanyPrompt(
  resolved: ResolvedCompany,
  site: SiteEvidence,
  offer: OfferProfile,
  location?: SearchLocation
): string {
  return `${formatOfferSection(offer)}
${formatLocationSection(location)}

Analyze this single company deeply (including About & Careers signals, 7-factor opportunity breakdown, role-aware decision-makers, and observed facts vs. hypotheses) and return one CompanyCard JSON object:

${formatSiteEvidence(site, { companyName: resolved.companyName })}`;
}

export function buildIndustryBatchPrompt(
  industryQuery: string,
  items: Array<{
    domain: string;
    title: string;
    snippet: string;
    searchPage: number;
    address?: string;
    phone?: string;
    site: SiteEvidence;
  }>,
  offer: OfferProfile,
  location?: SearchLocation
): string {
  const companyBlocks = items
    .map(
      (item, index) => `--- COMPANY #${index + 1} ---
${formatSiteEvidence(item.site, {
  companyName: item.title,
  snippet: item.snippet,
  searchPage: item.searchPage,
  address: item.address,
  phone: item.phone,
})}`
    )
    .join('\n\n');

  return `${formatOfferSection(offer)}
${formatLocationSection(location)}

INDUSTRY / NICHE QUERY: "${industryQuery}"

Evaluate, categorize, and compute the 7-factor opportunity breakdown for each of the ${items.length} discovered companies below based on their scraped pages, and return a JSON object with a "cards" array in the same order. Keep webId exact.

${companyBlocks}`;
}

export function buildOutreachPrompt(
  card: CompanyCardData,
  offer: OfferProfile,
  customInstruction?: string,
  senderName?: string,
  senderEmail?: string
): string {
  const facts = (card.observedFacts || [])
    .map((f) => `- [${f.category}] ${f.fact} (${f.sourceUrl})`)
    .join('\n');
  const leaders = card.founderAndLeadership
    .map((l) => `- ${l.name} (${l.role}${l.priorityRank ? `, ${l.priorityRank} buyer` : ''})`)
    .join('\n');
  const signOffName = senderName?.trim() || offer.productName;
  const replyEmail = senderEmail?.trim();

  return `${formatOfferSection(offer)}

SENDER IDENTITY FOR SIGN-OFF:
- Name: ${signOffName}
${replyEmail ? `- Reply-To Email: ${replyEmail}` : ''}

TARGET COMPANY:
- Name: ${card.companyName} (${card.webId})
- Industry / Category: ${card.category || card.industry}
- HQ: ${card.stats.headquarters}
- Summary: ${card.summary}
- Decision Makers:
${leaders || 'Leadership team'}
- Observed Facts:
${facts || card.strategyAndAlignment.currentIdeasAndFocus.map((x) => `- ${x}`).join('\n')}
- Buying Signals: ${(card.buyingSignals || []).join(', ') || 'Website growth signals'}
- Likely Requirements: ${card.strategyAndAlignment.likelyRequirements.join('; ')}

${customInstruction ? `CUSTOM TAILORING INSTRUCTION: ${customInstruction}` : ''}

Write evidence-backed, concise, human-sounding outreach drafts:
1. emailSubject (short, specific, no clickbait)
2. emailBody (under 130 words, formatted with real newline paragraph breaks: greeting line, 1-2 short paragraphs citing observed facts, CTA line, and sign-off with "${signOffName}" — NEVER output literal "[Your Name]")
3. linkedinMessage (under 65 words, conversational connection/DM signed by "${signOffName}" — no "[Your Name]" placeholders)
4. callScript (30-second opener introducing "${signOffName}" + 2 discovery questions)
5. factsUsed (exact list of observed facts/signals referenced in these drafts).`;
}
