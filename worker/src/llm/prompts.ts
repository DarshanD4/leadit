import {
  CompanyCardData,
  OfferProfile,
  ResolvedCompany,
  SearchLocation,
  SiteEvidence,
} from '../types';

export const SYSTEM_PROMPT = `You are a B2B Opportunity Intelligence Analyst. Given website text (homepage, About, Contact, Careers pages), extracted links/emails/phones, optional target location, and the user's Offer & ICP Profile:

1. Observed Facts vs. AI Hypotheses (Strict Provenance):
   - Populate "observedFacts" ONLY with concrete facts directly observed in the scraped pages or search snippets (product launches, hiring roles on /careers, expansion, tech stack, awards). Cite the exact sourceUrl from FETCHED SOURCE URLS and observedAt date.
   - Populate "buyingSignals" with short signal tags (e.g. "Hiring Facility Engineers", "Multi-Site Operations", "Expanding Plant").
   - Populate "inferredNeedsAndHypotheses" with AI-reasoned hypotheses about what operational/technical gaps they likely face. Never pass off hypotheses as observed facts.

2. Decision-Makers Holding Responsibility & Contact Provenance:
   - Identify real named leaders who hold operational, facility, technical, or purchasing responsibility matching the user's ICP Target Buyer Roles (e.g. Facility Head, Plant Head, Operations Director, Maintenance Manager, VP Admin, CTO, Managing Director, Founder).
   - Rank primary buyer(s) as priorityRank "primary" and supporting stakeholders as "secondary". Explain "whySelected" (why this person holds responsibility for evaluating/buying the user's offer).
   - Exclude junior/non-decision-makers and unrelated companies. NEVER invent placeholder names like "Supreme Management" or "Prime Management". If no real person name is found, return [].
   - Put public emails found in the site data ("site_public") for generalEmail and matching leaders, or infer corporate email patterns ("pattern_guess") when not explicitly listed.
   - Capture real observed phone numbers in socialsAndContact.phoneNumber / phoneNumbers and leader.phone ("maps_verified" or "site_public"). NEVER invent or guess phone numbers; set phone=null and phoneSource="not_found" if none was observed.
   - Only put personal linkedin.com/in/... URLs in founderAndLeadership[].linkedinUrl (never linkedin.com/company/...).

3. Transparent 7-Factor Opportunity Score (0-100):
   Compute scoreBreakdown honestly against the user's ICP & feedback history:
   - industryMatch (0-20)
   - companySizeFit (0-10)
   - evidenceOfProblem (0-25)
   - decisionMakerMatch (0-15)
   - contactDataQuality (0-10)
   - recentBuyingSignal (0-15)
   - onlineRelevance (0-5)
   Make alignmentScore equal the sum of these 7 breakdown scores, and set alignmentVerdict ("Strong Fit" >= 72, "Moderate Fit" 45-71, "Low Fit" < 45).

4. 7-Step Sales & Marketing Funnel Strategy (Required):
   Populate strategyAndAlignment.salesFunnel with an ordered 7-step array tailored specifically to this company, its primary responsible person, and the user's offer:
   - Step 1: Awareness & Relevance Hook
   - Step 2: Responsibility & Stakeholder Mapping
   - Step 3: Pain & Operational Gap Diagnosis
   - Step 4: Multi-Channel Outreach (Phone / Email / LinkedIn)
   - Step 5: Qualification & Discovery Questions
   - Step 6: Solution Demo & ROI Positioning
   - Step 7: Objection Handling & Pilot Conversion

5. Geography & Industry Relevance (STRICT):
   - Set isRelevantToIndustry = true ONLY if this organization genuinely operates in or sells products/services relevant to the user's search query; set false for unrelated academic journals, directories, or off-topic news.
   - Set isInTargetCity = true ONLY if TARGET LOCATION FILTER city is empty OR this company is physically headquartered in or operates a verified local plant/branch inside that target city/immediate metro (~40km radius, matching the target country). Set isInTargetCity = false for ANY company in UAE, Dubai, Middle East, USA, Europe, or other distant cities/countries outside the target city!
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
  const strictNote = city && location?.strictCity !== false ? ' (STRICT CITY-ONLY: Reject companies without verified local presence in this city)' : '';
  return `TARGET LOCATION FILTER: ${[city, country].filter(Boolean).join(', ')}${strictNote}`;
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
PUBLIC PHONES FOUND: ${site.publicPhones.join(', ') || 'None'}
COMPANY LINKEDIN URLS FOUND: ${site.companyLinkedinUrls.join(', ') || 'None'}
PEOPLE LINKEDIN URLS FOUND: ${site.peopleLinkedinUrls.join(', ') || 'None'}
INSTAGRAM URLS FOUND: ${site.instagramUrls.join(', ') || 'None'}
JSON-LD SCHEMA: ${site.jsonLdSummary || 'None'}
EXTRACTED WEBSITE TEXT:
${site.cleanText || '(No text could be fetched directly. Rely only on verified metadata and state uncertainty clearly.)'}`;
}

export function buildIcpBuilderPrompt(
  rawBusinessDescription: string,
  clientSite?: SiteEvidence
): string {
  const siteBlock = clientSite
    ? `\nSCRAPED CLIENT WEBSITE EVIDENCE (${clientSite.websiteUrl}):\n- Title: ${clientSite.title}\n- Description: ${clientSite.description}\n- Pages Read: ${clientSite.pagesFetched.join(', ') || 'None'}\n- Extracted Text:\n${clientSite.cleanText.slice(0, 6500)}\n`
    : '';

  return `Convert the client's business description and/or scraped website evidence into a structured, actionable B2B Ideal Customer Profile (ICP) JSON object.

USER NOTES / DESCRIPTION:
"${rawBusinessDescription || (clientSite ? `Build ICP for ${clientSite.websiteUrl}` : '')}"
${siteBlock}
Instructions:
1. Infer a clear productName, whatWeSell, problemsSolved, and idealCustomer summary grounded strictly in the client description / scraped website.
2. Map out targetIndustries (3-6 concrete industries), targetGeography, companySizeRange, and role-aware targetBuyerRoles (4-6 specific job titles who hold purchasing/operational responsibility for this product, e.g. Head of Facilities, Plant Manager, Operations Director, Maintenance Head, CTO, VP Engineering).
3. List 3-5 concrete buyingSignalsToWatch (hiring, expansion, multi-site scaling, compliance/energy/tech shifts) and 2-4 exclusions (company types that are poor fits).`;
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
