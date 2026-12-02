# LeadFit — AI Lead & Opportunity Intelligence Platform (\$0 Stack)

> **Core Positioning:** *"Don't just find leads. Find opportunities."*
> **How to use this file:** Put it in the root of your repo as `PROJECT.md` (or `CLAUDE.md` if using Claude Code). Tell your AI coding tool: *"Read PROJECT.md fully before every task. Follow the scope, schema, and rules exactly. Do not add features that are not in the MVP scope."*

## 0. Decisions Locked on Day 0 (\$0 Scalable Stack)

| \# | Decision | Choice (\$0 Cost, No Credit Card Required) | 
| ----- | ----- | ----- | 
| 1 | **Core UX (Dual Mode)** | **Mode 1: Single Company Deep Dive** (1 company name → 1 deep opportunity card) + **Mode 2: ICP-Guided Industry Discovery ("Cloud Surfing")** (natural-language prompt or industry niche → discover 5–8 matching companies as visual opportunity cards). | 
| 2 | **Frontend & Hosting** | **React + TypeScript + Vite + Tailwind CSS** hosted on **Firebase Hosting (Free Spark Plan)**. | 
| 3 | **Auth & Database** | **Firebase Authentication** (Google + Email/Password) + **Cloud Firestore** on the **Free Spark Plan** (zero billing account required). | 
| 4 | **Backend Worker** | **Cloudflare Workers (Free Tier: 100k req/day, commercial use allowed)** or **Vercel Serverless Functions** — handles CORS-free website fetching, link/email extraction, Firebase token verification, and secure Gemini API calls. | 
| 5 | **AI Engine** | **Google AI Studio Free Tier** (`GEMINI_API_KEY`). Uses `gemini-2.5-flash` (Single Company Deep Dive, ICP Builder & Outreach Drafts) and `gemini-2.5-flash-lite` (Industry Discovery batch parsing) with strict Structured JSON Output (`responseSchema`). | 
| 6 | **Web Discovery & Extraction** | **Clearbit Autocomplete** (free, no key) + **Free Web Search** (DuckDuckGo HTML / Tavily / Brave Search free tier) + **Public Website HTML Extraction** (`/`, `/about`, `/contact`, `/careers`) for emails, LinkedIn, Instagram, and buying signals. | 
| 7 | **Provenance & Honesty Rules** | **No scraping behind logins.** Extract only public links/emails from websites and search snippets. Separate **verified public data** from **AI-inferred hypotheses** and **pattern-guessed emails**, and track source URLs + observation dates. | 

## 1. Product Definition

**One-liner:** Describe what you sell in plain language—LeadFit builds your Ideal Customer Profile (ICP), discovers matching companies or inspects any specific target, researches their website & buying signals, identifies the right role-specific decision-makers, and explains *why* they need your offer with ready-to-edit outreach drafts.

**Core promise:** *"From a plain-English business description to researched companies, role-matched decision-makers, reliable contact data, and evidence-backed reasons to reach out—in seconds."*

**Competitive Edge:** Unlike generic contact databases (Apollo, Hunter), LeadFit competes on **opportunity reasoning**—connecting real website/hiring/expansion signals directly to the user's specific offer, target buyer roles, and past lead-quality feedback.

## 2. Core Feature Ideas & Scope (P0 → P2)

### P0 — Essential Core Loop

1. **Firebase Auth:** Email/password + Google sign-in.

2. **Natural-Language Business-to-ICP Builder:**

   * User enters a plain-English description of their business (e.g., *"I sell AI-powered WhatsApp chatbots to real estate developers in Tamil Nadu..."*) or fills structured fields.

   * AI generates a structured, editable **ICP**: target industries, geography, company size/stage, **role-aware target buyers** (e.g., *CTO* for SaaS, *Marketing Head* for agencies, *Operations Head* for automation, *Procurement Head* for construction), pain points solved, buying signals to watch for, and exclusions.

3. **Dual-Mode Discovery & Research:**

   * **Single Company Mode:** Enter 1 company name or domain → resolves domain, crawls public pages (`/`, `/about`, `/contact`, `/careers`), extracts socials/emails, and builds a full Opportunity Card.

   * **Industry / Campaign Discovery ("Cloud Surfing"):** Enter an industry, location, or natural-language search plan → discovers 5–8 matching companies, deduplicates by root domain (`webId`), extracts public data in parallel, and renders a grid of Opportunity Cards.

4. **Role-Aware Decision-Maker Discovery:**

   * Dynamically prioritizes buyers matching the user's offer rather than defaulting only to the founder (ranks **Primary Buyer** vs. **Secondary Contacts** with an explanation of *why* each role was selected).

5. **5-Tier Contact Data Reliability & Provenance:**

   * Clearly labels every email with status (`site_public` | `provider_enriched` | `verified` | `pattern_guess` | `not_found`), source URL, observation date, and person-company association confidence. Includes 1-click LinkedIn profile or pre-filled LinkedIn People Search fallback links, plus company Instagram/LinkedIn URLs.

6. **Transparent 7-Factor Opportunity Scoring (0–100):**

   * Breakdown with cited evidence (never shown as a single black-box number):

     * **Industry Match:** `0–20`

     * **Company-Size Fit:** `0–10`

     * **Evidence of Problem Solved:** `0–25`

     * **Decision-Maker Match:** `0–15`

     * **Contact Data Quality:** `0–10`

     * **Recent Buying Signal:** `0–15` (funding, expansion, hiring, launches, tech adoption)

     * **Online / Business Relevance:** `0–5`

   * Clearly separates **Observed Facts** (with source URL + date) from **AI-Inferred Needs & Hypotheses**.

### P1 — Action, Outreach & Pipeline

7. **Evidence-Backed Multi-Channel Outreach Assistant:**

   * Generates editable drafts for **Cold Email**, **LinkedIn Message**, and **Call Script** grounded in the company's specific buying signals, explicitly listing which research facts were used.

8. **Lead Pipeline & Feedback-Driven Learning Loop:**

   * CRM-style pipeline stages: `Discovered → Qualified → Contacted → Replied → Meeting → Customer / Lost`, plus notes and next-action tracking.

   * 1-click feedback labels (*Good lead, Wrong company, Wrong contact, Bounced email, Replied, Meeting booked, Converted*) stored as feedback events to refine future AI search queries and scoring weights.

9. **Saved Workspace ("How They All Stand") & CSV Export:**

   * Filter/compare all saved cards by Alignment Score, Priority Tier, Industry, Buying Signals, or Pipeline Stage, and export clean CSVs.

### P2 — Interactive Research Agent & Recurring Intelligence (v2)

10. **Interactive Research Agent Commands:** Follow-up actions inside any card or campaign: *"Find 5 more companies like this," "Switch target buyer role to Operations Head,"* or *"Deepen research on hiring/expansion signals."*

11. **Recurring Research & Signal Alerts:** Scheduled re-checks on saved companies to flag fresh hiring, product launches, or expansion news.

## 3. Tech Stack & Repo Structure

* **Frontend (`/web`):** React 19 + TypeScript + Vite, Tailwind CSS, Lucide Icons, React Router, Firebase JS SDK (`firebase/auth`, `firebase/firestore`), `react-hook-form` + `zod`

* **Backend Worker (`/worker`):** Cloudflare Worker (TypeScript, Wrangler) or Vercel Node Function (`@google/genai`, `cheerio` / `HTMLRewriter`)

* **Database & Rules (`/firebase`):** `firestore.rules`, `firestore.indexes.json`, `firebase.json`

### Repo Structure

```
/
├─ PROJECT.md
├─ firebase.json
├─ firestore.rules
├─ firestore.indexes.json
├─ worker/                           # Cloudflare Worker / Vercel API backend
│  ├─ wrangler.toml
│  └─ src/
│     ├─ index.ts                    # Router: /api/icp, /api/company, /api/industry, /api/outreach
│     ├─ auth/verifyFirebase.ts      # Verifies Firebase ID token via Google public keys
│     ├─ discovery/
│     │  ├─ resolveDomain.ts         # Clearbit autocomplete + domain deduplication
│     │  ├─ searchIndustry.ts        # Free web search for ICP/industry -> domains
│     │  └─ extractSite.ts           # Fetch /, /about, /contact, /careers -> text, signals, emails, LinkedIn, IG
│     └─ llm/
│        ├─ gemini.ts                # @google/genai client + structured responseSchema
│        └─ prompts.ts               # Prompts for ICP builder, research/scoring, and outreach drafts
└─ web/                              # React frontend (deployed to Firebase Hosting)
   └─ src/
      ├─ lib/ (firebase.ts, api.ts, types.ts, csv.ts)
      ├─ hooks/ (useAuth, useICPProfile, useSavedCards)
      ├─ pages/ (Login, Workspace, Legal)
      └─ components/ (Navbar, ICPBuilderModal, DualSearchHero, OpportunityCard, OutreachDrawer, SavedGrid, EmptyState)

```

## 4. Data Model (Cloud Firestore — Normalized Entities)

All user data is scoped under `users/{uid}` so Firestore Spark rules remain fast, isolated, and completely free.

```
users/{uid}
  email: string
  displayName: string
  dailyLookups: { date: string, count: number }   # Free-tier guardrail (e.g., max 25/day)
  createdAt: Timestamp

users/{uid}/profiles/icp                          # Business Profile + AI-Generated Structured ICP
  rawBusinessDescription: string                  # Natural-language input
  productName: string
  whatWeSell: string
  problemsSolved: string[]
  targetIndustries: string[]
  targetGeography: string[]
  companySizeRange: string                        # e.g. "10-200 employees" or "Series A+"
  targetBuyerRoles: string[]                      # Role-aware mapping (e.g. ["Sales Head", "Marketing Head", "Founder"])
  buyingSignalsToWatch: string[]                  # e.g. ["hiring sales", "new project launch"]
  exclusions: string[]
  feedbackSummary: string[]                       # Learned preferences from past lead feedback
  updatedAt: Timestamp

users/{uid}/campaigns/{campaignId}                # Search & Discovery Campaign History
  mode: "single" | "industry"
  query: string
  generatedSearchPlan: string
  discoveredCount: number
  createdAt: Timestamp

users/{uid}/cards/{webId}                          # Researched Company Opportunity Card (keyed by root domain)
  id: string
  campaignId: string | null
  companyName: string
  webId: string                                   # Normalized root domain (e.g. "abcproperties.in")
  websiteUrl: string
  logoUrl: string | null
  industry: string
  location: string
  summary: string
  stats: {
    foundedYear: string | null
    employeeCount: string
    headquarters: string
    fundingOrStage: string
    marketStanding: string
  }
  observedFacts: Array<{
    fact: string
    category: "product" | "hiring" | "expansion" | "news" | "tech"
    sourceUrl: string
    observedAt: string                            # ISO date string
  }>
  buyingSignals: string[]
  currentIdeasAndFocus: string[]                  # Active initiatives found on site
  inferredNeedsAndHypotheses: string[]            # Clearly labeled AI hypotheses
  decisionMakers: Array<{
    name: string
    role: string
    department: string
    priorityRank: "primary" | "secondary"
    whySelected: string                           # Explains role match to user's offer
    email: string | null
    emailStatus: "site_public" | "provider_enriched" | "verified" | "pattern_guess" | "not_found"
    verificationSource: string | null
    verifiedAt: string | null
    associationConfidence: "high" | "medium" | "low"
    linkedinUrl: string | null
  }>
  socialsAndContact: {
    generalEmail: string | null
    companyLinkedin: string | null
    instagramUrl: string | null
  }
  opportunityScore: {
    total: number                                 # 0-100 composite
    priority: "High" | "Medium" | "Low"
    breakdown: {
      industryMatch: number                       # 0-20
      companySizeFit: number                      # 0-10
      evidenceOfProblem: number                   # 0-25
      decisionMakerMatch: number                  # 0-15
      contactDataQuality: number                  # 0-10
      recentBuyingSignal: number                  # 0-15
      onlineRelevance: number                     # 0-5
    }
    whyItMatches: string[]
    potentialBlockers: string[]
    suggestedAction: string
  }
  outreachDrafts: {
    emailSubject: string
    emailBody: string
    linkedinMessage: string
    callScript: string
    factsUsed: string[]                           # Provenance of evidence cited in drafts
  } | null
  pipelineStatus: "Discovered" | "Qualified" | "Contacted" | "Replied" | "Meeting" | "Customer" | "Lost"
  feedbackLabels: string[]                        # e.g. ["good_lead", "replied"]
  notes: string
  nextAction: string
  createdAt: Timestamp
  updatedAt: Timestamp

```

### Firestore Security Rules (`firestore.rules`)

```
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /users/{uid} {
      allow read, create, update: if request.auth != null && request.auth.uid == uid;

      match /profiles/{docId} {
        allow read, write: if request.auth != null && request.auth.uid == uid;
      }
      match /campaigns/{campaignId} {
        allow read, write: if request.auth != null && request.auth.uid == uid;
      }
      match /cards/{cardId} {
        allow read, write: if request.auth != null && request.auth.uid == uid;
      }
    }
  }
}

```

## 5. Backend Worker Endpoints (`worker/`)

Every request requires `Authorization: Bearer <firebaseIdToken>`, verified against Google's public JWT keys before execution.

1. **`POST /api/icp` (Business-to-ICP Builder):**

   * Input: `{ rawBusinessDescription: string }`

   * Uses `gemini-2.5-flash` to convert natural language into the structured `ICP` object (automatically mapping the user's offer to the most relevant buyer roles, pain points, signals, and exclusions).

2. **`POST /api/company` (Single Company Deep Dive):**

   * Input: `{ query: string, icpProfile: ICPProfile }`

   * Resolves domain → fetches `/`, `/about`, `/contact`, `/careers` → extracts text, public emails, LinkedIn/Instagram URLs, and dated `observedFacts` → calls `gemini-2.5-flash` to compute the 7-factor `opportunityScore`, rank role-aware `decisionMakers`, distinguish observed facts vs. `inferredNeedsAndHypotheses`, and generate `outreachDrafts`.

3. **`POST /api/industry` (ICP-Guided Industry Discovery / "Cloud Surfing"):**

   * Input: `{ industryQuery: string, icpProfile: ICPProfile }`

   * Runs free web search using the query + ICP filters → deduplicates up to 6 root domains → runs parallel lightweight site extraction → uses `gemini-2.5-flash-lite` to return 5–6 structured Opportunity Cards.

4. **`POST /api/outreach` (Regenerate / Tailor Outreach Drafts):**

   * Input: `{ card: CompanyCardData, icpProfile: ICPProfile, customInstruction?: string }`

   * Regenerates editable Email, LinkedIn DM, and Call Script citing specific `observedFacts`.

## 6. Frontend Screens & UX (`/web`)

1. **Login / Sign Up (`/login`):** Google + Email/Password auth via Firebase.

2. **Main Workspace (`/`):**

   * **Top Navbar:** Brand (`LeadFit`), **"My ICP & Offer"** pill button (opens the Natural-Language Business-to-ICP Builder modal), Pipeline summary counters, and Sign Out.

   * **Dual-Mode Search Hero:**

     * Mode Switcher: **`Single Company`** | **`Industry / ICP Surf`**

     * Search Input + **"Find Opportunities"** button + 1-click **"Load Sample Business & Search"** button for instant onboarding.

   * **Opportunity Card Grid / Detail View:**

     * **Header:** Logo, Company Name, `webId` badge, Website, LinkedIn, Instagram, HQ, Employee Count, Funding/Stage, and **0–100 Opportunity Score** (`High` / `Medium` / `Low` Priority).

     * **7-Factor Score Breakdown Bar:** Visual expandable breakdown showing exact points and reasons.

     * **Observed Facts vs. Inferred Needs:** Clearly separated tabs/blocks with clickable source URLs and observation dates.

     * **Role-Aware Decision-Makers:** Primary & Secondary buyer badges, *Why Selected* tag, Copyable Email with 5-tier reliability pill (`Public` vs `Pattern Guess`), and LinkedIn link (direct or pre-filled search fallback).

     * **Outreach Drawer / Tabs:** Editable Cold Email, LinkedIn Message, and Call Script with Copy buttons and *Facts Used* citations.

     * **Pipeline & Feedback Bar:** Stage selector (`Discovered → Customer`), 1-click quality feedback chips (*Good Lead, Wrong Role, Bounced, Replied*), and notes.

   * **Saved Workspace ("How They All Stand"):** Filterable grid/table of all saved cards by Priority, Buying Signals, Industry, or Pipeline Stage + **CSV Export**.

3. **Legal & Compliance Footer:**

   * *"Company intelligence, social links, and contact patterns are gathered from public sources and AI analysis. Inferred needs are hypotheses; verify contact details and respect opt-out and anti-spam laws before outreach."*

## 7. Environment Variables & Secrets

**Worker Secrets (`wrangler secret put` or Vercel Env):**

```
GEMINI_API_KEY=                  # Free API key from Google AI Studio
FIREBASE_PROJECT_ID=             # Firebase project ID for JWT verification
ALLOWED_ORIGIN=                  # Firebase Hosting URL (e.g. https://your-app.web.app)

```

**Frontend `/web/.env`:**

```
VITE_FIREBASE_API_KEY=...
VITE_FIREBASE_AUTH_DOMAIN=...
VITE_FIREBASE_PROJECT_ID=...
VITE_FIREBASE_STORAGE_BUCKET=...
VITE_FIREBASE_MESSAGING_SENDER_ID=...
VITE_FIREBASE_APP_ID=...
VITE_WORKER_API_URL=http://localhost:8787

```

## 8. 8-Day Build Plan

| Day | Goal | Done When | 
| ----- | ----- | ----- | 
| 1 | **Repo & Auth:** Scaffold `/web` (React+TS+Tailwind) and `/worker` (Cloudflare Worker/Vercel). Configure Firebase Auth, `firestore.rules`, and protected routes. | User signs in and reaches the workspace on Firebase Spark. | 
| 2 | **Business-to-ICP Builder (`POST /api/icp`):** Build natural-language input modal + Gemini structured ICP generator + editable ICP form saved to `users/{uid}/profiles/icp`. | Pasting a business description generates and saves a structured ICP with target buyer roles. | 
| 3 | **Opportunity Card UI (Mock Data):** Build `OpportunityCard`, 7-factor score breakdown, Observed Facts vs. Hypotheses badges, Decision-Maker rows, and `OutreachDrawer` with realistic mock data. | Full Opportunity Card and Outreach tabs render cleanly. | 
| 4 | **Domain Resolver & Site Extractor:** Implement `resolveDomain.ts` and `extractSite.ts` in `/worker` (fetching `/`, `/about`, `/contact`, `/careers` for text, dated facts, emails, LinkedIn, and Instagram). | Worker extracts real metadata, links, and signals from any domain. | 
| 5 | **Single Company Opportunity Endpoint (`POST /api/company`):** Wire `gemini-2.5-flash` with strict `responseSchema` to generate the 7-factor score, role-matched contacts, and outreach drafts; auto-save to Firestore. | Searching 1 real company generates and saves a live Opportunity Card. | 
| 6 | **Industry / ICP Discovery (`POST /api/industry`):** Implement `searchIndustry.ts` + parallel extraction + `gemini-2.5-flash-lite` batch cards + `campaigns` logging. | Searching an industry/niche returns 5–6 live Opportunity Cards. | 
| 7 | **Pipeline, Feedback Loop & CSV Export:** Build `SavedGrid` ("How They All Stand") with pipeline stages, feedback chips (stored into `feedbackSummary`), notes, and CSV export. | Users can track leads, log feedback, compare cards, and export CSV. | 
| 8 | **Hardening & Deploy:** Add daily lookup cap, error/empty states, compliance footer, deploy `/worker` to Cloudflare/Vercel and `/web` to Firebase Hosting. | Live production app running end-to-end on \$0 free tiers. | 

## 9. Vibe-Coding Prompts (Paste One at a Time, in Order)

> Prefix every prompt with: *"Read PROJECT.md. Only implement what this prompt asks. Keep TypeScript strict. After finishing, list the files you changed and how I can test it."*

**P1 – Scaffold & Firebase Auth**

```
Set up the repo per Section 3: Vite React TS app in /web with Tailwind CSS, Lucide icons, React Router, and Firebase JS SDK (Auth + Firestore), plus /worker for our backend API and firestore.rules from Section 4. Implement Google and Email/Password sign-in with protected routes.

```

**P2 – Natural-Language Business-to-ICP Builder**

```
Implement POST /api/icp in /worker using @google/genai (gemini-2.5-flash) and the ICPBuilderModal in /web per Section 2 and 5.1. Allow users to enter a plain-English business description (plus a 1-click sample prompt), generate a structured editable ICP with role-aware target buyers, and save to users/{uid}/profiles/icp.

```

**P3 – Opportunity Card & Outreach UI (Mock Data)**

```
Build DualSearchHero (Single Company vs Industry/ICP Surf toggle), OpportunityCard (header, 7-factor score breakdown, Observed Facts with source URLs/dates vs Inferred Needs badges, Role-Aware Decision-Makers with 5-tier email reliability badges and LinkedIn fallback URLs, Instagram/LinkedIn links), and OutreachDrawer (editable Email, LinkedIn DM, Call Script with Facts Used citations) wired to mock data.

```

**P4 – Worker Auth, Domain Resolver & Site Extractor**

```
In /worker, implement Firebase ID token verification (verifyFirebase.ts), resolveDomain.ts (Clearbit autocomplete + domain normalization), and extractSite.ts to fetch public pages (/, /about, /contact, /careers) and extract clean text, dated observations, public emails, LinkedIn URLs, and Instagram URLs.

```

**P5 – Single Company Opportunity Endpoint (`POST /api/company`)**

```
Implement POST /api/company in /worker per Section 5.2 using gemini-2.5-flash with strict JSON responseSchema so it evaluates the company against the user's ICP, computes the 7-factor score, ranks role-aware decision-makers, and generates outreach drafts. Connect Single Company mode in /web and auto-save to users/{uid}/cards/{webId}.

```

**P6 – Industry / ICP Discovery Endpoint (`POST /api/industry`)**

```
Implement searchIndustry.ts and POST /api/industry in /worker per Section 5.3 to discover 5–6 matching companies for an industry/ICP query, extract public site data in parallel, and return Opportunity Cards via gemini-2.5-flash-lite. Connect Industry Surf mode in /web with "Save Card" and "Save All" buttons.

```

**P7 – Pipeline, Feedback Loop & Saved Workspace**

```
Build SavedGrid ("How They All Stand") reading real-time from users/{uid}/cards with filters (Priority, Industry, Pipeline Stage), pipeline stage selector, 1-click lead quality feedback chips that append insights to users/{uid}/profiles/icp.feedbackSummary, notes, and CSV export.

```

**P8 – Hardening & Deployment**

```
Add daily lookup count guardrails on users/{uid}, loading/empty/error states, the legal/compliance footer from Section 6, and deployment configurations for Firebase Hosting and Cloudflare Workers/Vercel.

```