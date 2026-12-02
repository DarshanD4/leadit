# LeadFit — Company Intelligence & Industry Discovery App ($0 Stack)

> **How to use this file:** Put it in the root of your repo as `PROJECT.md` (or `CLAUDE.md` if using Claude Code). Tell your AI coding tool: *"Read PROJECT.md fully before every task. Follow the scope, schema, and rules exactly. Do not add features that are not in the MVP scope."*

---

## 0. Decisions locked on Day 0 ($0 Scalable Stack)

| # | Decision | Choice ($0 Cost, No Credit Card Required) |
|---|----------|-------------------------------------------|
| 1 | Core UX (Dual Mode) | **Mode 1: Single Company Lookup** (type 1 company name → 1 deep card) + **Mode 2: Industry Discovery ("Cloud Surfing")** (type an industry/niche → discover 5–8 matching companies as visual cards). |
| 2 | Frontend & Hosting | **React + TypeScript + Vite + Tailwind CSS** hosted on **Firebase Hosting (Free Spark Plan)**. |
| 3 | Auth & Database | **Firebase Authentication** (Google + Email/Password) + **Cloud Firestore** on the **Free Spark Plan** (zero billing account required). |
| 4 | Backend Worker (Scraper & API Proxy) | **Cloudflare Workers (Free Tier: 100k req/day, commercial use allowed)** or **Vercel Serverless Functions** — handles CORS-free website fetching, link extraction, Firebase token verification, and secure Gemini API calls. |
| 5 | AI Engine | **Google AI Studio Free Tier** (`GEMINI_API_KEY`). Uses `gemini-3.8-flash` (Single Company Deep Dive) and `gemini-3.5-flash-lite` (Industry Discovery batch parsing) with strict Structured JSON Output (`responseSchema`). |
| 6 | Web Discovery & Data Extraction | **Clearbit Autocomplete** (free, no key) + **Free Web Search** (DuckDuckGo HTML / Tavily / Brave Search free tier) + **Public Website HTML Extraction** (`/`, `/about`, `/contact`, `/careers`) for emails, LinkedIn, and Instagram URLs. |
| 7 | LinkedIn, Instagram & Email Rules | **No scraping behind logins.** Extract only public links/emails present on company websites and public search snippets. Label guessed founder email formats clearly as `"pattern_guess"`, and provide 1-click **LinkedIn People Search** fallback URLs. |

---

## 1. Product definition

**One-liner:** Enter what you sell once. Search either **one company name** or **an entire industry niche**—get visual intelligence cards showing **Founders/CEO, emails, LinkedIn, Instagram, company stats, what they are currently building, their likely requirements, and how well your product aligns with them.**

**Core promise:** "Surf any industry or inspect any company—see who runs them, how they stand, and whether your product fits in seconds."

**Honesty & Transparency Rule:** Clearly separate **verified public data** (extracted directly from their website/links) from **AI-inferred requirements** and **email pattern guesses** in the UI.

---

## 2. MVP scope (strict)

### IN scope
1. **Firebase Auth:** Email/password + Google sign-in.
2. **Quick Offer Setup (30 seconds):** Lightweight 3-field profile (`productName`, `whatWeSell`, `problemsSolved`, `idealCustomer`) stored in Firestore, editable anytime via a top-bar modal.
3. **Dual-Mode Search Bar:**
   * **Company Mode:** Type 1 company name or domain (e.g., `"Zoho"` or `"linear.app"`) → returns 1 detailed Company Intelligence Card.
   * **Industry Mode ("Cloud Surfing"):** Type an industry or niche (e.g., `"D2C skincare brands in India"` or `"B2B SaaS devtools"`) → discovers 5–8 matching companies on the web, extracts their details, and displays a grid of Company Cards.
4. **The Company Intelligence & Alignment Card:**
   * **Identity & Stats:** Logo, Company Name, `webId` (domain), clickable Website URL, Industry, HQ, Founded Year, Employee Count, Funding/Stage, and Market Standing summary.
   * **Founder & Leadership:** Founder(s), Co-Founders, CEO with Role, Email (Copy button + `Verified Public` / `Pattern Guess` badge), and LinkedIn button (direct `linkedin.com/in/...` URL or pre-filled LinkedIn search link).
   * **Socials & General Contact:** General company email (`hello@`, `info@`), Company LinkedIn URL, and Instagram URL (`instagram.com/...`).
   * **Needs, Ideas & Alignment Section:**
     * *Current Ideas & Focus:* What the company is actively building or pushing right now.
     * *Likely Requirements:* Inferred operational/technical needs tied to website signals.
     * *Product Alignment Verdict:* `Strong Fit` | `Moderate Fit` | `Low Fit` + `0–100` Alignment Score, *Why We Align*, *Potential Blockers*, and a copyable *Suggested Pitch*.
5. **Saved Workspace ("How They All Stand"):** Save any discovered card to Firestore, filter by Alignment Verdict (`Strong Fit`, `Moderate Fit`, `Low Fit`), Industry, or Pipeline Status (`new | contacted | replied | won | lost`), add notes, and export to CSV.

### OUT of scope (v2 backlog)
Paid enrichment APIs (Apollo/Hunter), automated email sending, sequences, LinkedIn/Instagram browser automation, Stripe billing/credits, team roles, Chrome extension.

---

## 3. Tech stack & Repo structure

* **Frontend (`/web`):** React 19 + TypeScript + Vite, Tailwind CSS, Lucide Icons, React Router, Firebase JS SDK (`firebase/auth`, `firebase/firestore`), `react-hook-form` + `zod`
* **Backend Worker (`/worker`):** Cloudflare Worker (TypeScript, Wrangler) or Vercel Node Function (`@google/genai`, `cheerio` / `HTMLRewriter`)
* **Database & Rules (`/firebase`):** `firestore.rules`, `firestore.indexes.json`, `firebase.json`

### Repo structure
```
/
├─ PROJECT.md
├─ firebase.json
├─ firestore.rules
├─ firestore.indexes.json
├─ worker/                           # Cloudflare Worker / Vercel API backend
│  ├─ wrangler.toml                  # (or vercel.json)
│  └─ src/
│     ├─ index.ts                    # Router: POST /api/company & POST /api/industry
│     ├─ auth/verifyFirebase.ts      # Verifies Firebase ID token via Google public keys
│     ├─ discovery/
│     │  ├─ resolveDomain.ts         # Clearbit autocomplete + domain normalizer
│     │  ├─ searchIndustry.ts        # Free web search for industry -> domains
│     │  └─ extractSite.ts           # Fetch /, /about, /contact -> text, emails, LinkedIn, IG
│     └─ llm/
│        ├─ gemini.ts                # @google/genai client + structured responseSchema
│        └─ prompts.ts               # Grounded prompts for single & batch extraction
└─ web/                              # React frontend (deployed to Firebase Hosting)
   └─ src/
      ├─ lib/ (firebase.ts, api.ts, types.ts, csv.ts)
      ├─ hooks/ (useAuth, useOfferProfile, useSavedCards)
      ├─ pages/ (Login, Workspace, Legal)
      └─ components/ (Navbar, OfferModal, DualSearchHero, CompanyCard, CardDetailModal, SavedGrid, EmptyState)
```

---

## 4. Data model (Cloud Firestore)

All user data is scoped under `users/{uid}` so Firestore Spark rules remain fast and isolated.

```
users/{uid}
  email: string
  displayName: string
  dailyLookups: { date: string, count: number }   # Free-tier abuse guardrail (e.g., max 25/day)
  createdAt: Timestamp

users/{uid}/profile/offer                          # Single doc: User's Offer Profile
  productName: string
  whatWeSell: string                               # 1-3 sentences
  problemsSolved: string                           # Key pain points solved
  idealCustomer: string                            # Target industry, size, or stage
  updatedAt: Timestamp

users/{uid}/cards/{webId}                          # Saved Company Cards (keyed by domain, e.g. "zoho.com")
  id: string
  companyName: string
  webId: string                                    # Normalized root domain
  websiteUrl: string
  logoUrl: string | null
  industry: string
  summary: string
  stats: {
    foundedYear: string | null
    employeeCount: string
    headquarters: string
    fundingOrStage: string
    marketStanding: string
  }
  founderAndLeadership: Array<{
    name: string
    role: string                                   # Founder, Co-Founder, CEO, CTO
    email: string | null
    emailSource: "site_public" | "pattern_guess" | "not_found"
    linkedinUrl: string | null
  }>
  socialsAndContact: {
    generalEmail: string | null
    companyLinkedin: string | null
    instagramUrl: string | null
  }
  strategyAndAlignment: {
    currentIdeasAndFocus: string[]
    likelyRequirements: string[]
    alignmentVerdict: "Strong Fit" | "Moderate Fit" | "Low Fit"
    alignmentScore: number                         # 0-100
    whyWeAlign: string[]
    potentialBlockers: string[]
    suggestedPitch: string
  }
  pipelineStatus: "new" | "contacted" | "replied" | "won" | "lost"
  notes: string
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

      match /profile/{docId} {
        allow read, write: if request.auth != null && request.auth.uid == uid;
      }
      match /cards/{cardId} {
        allow read, write: if request.auth != null && request.auth.uid == uid;
      }
    }
  }
}
```

---

## 5. Backend Worker Pipelines (`worker/`)

Every request to the worker must include `Authorization: Bearer <firebaseIdToken>`. The worker verifies the JWT signature against Google's public certs before running any search or Gemini call.

### 5.1 Mode 1: `POST /api/company` (Single Company Deep Dive)
**Input:** `{ query: string, offerProfile: OfferProfile }`
1. **Resolve Domain:** Clean input or query `https://autocomplete.clearbit.com/v1/companies/suggest?query={query}` to get `companyName`, `webId` (domain), and `logoUrl`.
2. **Extract Website Evidence (`extractSite(webId)`):**
   * Fetch `/` + `/about` (or `/about-us`) + `/contact` (`6s` timeout, `150KB` cap per page, clear `User-Agent`).
   * Parse `<title>`, `<meta name="description">`, `og:description`, and JSON-LD `Organization` schema.
   * Regex-extract public emails (`mailto:` and visible email strings, filtering out image/asset false positives like `icon@2x.png`).
   * Regex-extract social links (`linkedin.com/company/...`, `linkedin.com/in/...`, `instagram.com/...`).
   * Strip HTML tags and keep up to `6,000` chars of clean page text.
3. **AI Synthesis (`gemini-3.8-flash`):**
   * Pass the extracted site text, discovered emails/socials, and the user's `offerProfile` into Gemini using `responseSchema` (Structured JSON Output).
   * Return the complete `CompanyCardData` object to the frontend, which automatically saves/upserts it into `users/{uid}/cards/{webId}`.

### 5.2 Mode 2: `POST /api/industry` (Industry Discovery / "Cloud Surfing")
**Input:** `{ industryQuery: string, offerProfile: OfferProfile }`
1. **Discover Matching Domains (`searchIndustry(industryQuery)`):**
   * Query free web search (e.g., DuckDuckGo HTML search endpoint or Tavily/Brave free tier) with `"{industryQuery}" official website` and extract up to **6 unique, non-directory company domains** (filtering out `linkedin.com`, `wikipedia.org`, `instagram.com`, `crunchbase.com`, `youtube.com`, etc.).
2. **Parallel Lightweight Extraction (`Promise.allSettled`):**
   * Run `extractSite(domain)` concurrently across all 6 discovered domains (`5s` timeout per domain) to gather each company's title, description, public emails, LinkedIn URL, Instagram URL, and core text.
3. **Batch AI Card Generation (`gemini-3.5-flash-lite`):**
   * Pass the extracted data for all 6 sites + `offerProfile` into `gemini-3.5-flash-lite` with an array `responseSchema` (`cards: CompanyCardData[]`).
   * Return the array of 5–6 complete `CompanyCardData` cards so the UI renders an instant discovery grid where the user can click **"Save Card"** (or auto-save) to Firestore.

### 5.3 Gemini System Prompt (Grounded & Honest)
```
You are a B2B company intelligence analyst. Given website text, extracted links/emails, and the user's Offer Profile:
1. Identify the company's stats, market standing, and key leadership (Founders, Co-Founders, CEO).
2. Emails: Use public emails found in the site data ("site_public"). If a founder's personal email is not listed, infer the standard domain pattern (e.g. firstname@domain.com) ONLY if the domain is verified, and mark emailSource as "pattern_guess". Never mark a guess as public.
3. Socials: Include linkedinUrl and instagramUrl ONLY if present in the provided extracted links or clearly verified in the text; otherwise return null.
4. Needs & Alignment: Identify what the company is currently building (currentIdeasAndFocus) and their likely requirements grounded strictly in their website text. Score alignment (0-100) honestly against the user's Offer Profile.
Return valid JSON matching the exact schema.
```

---

## 6. Frontend: Screens & UI Layout (`/web`)

### 1. Login / Sign Up (`/login`)
* Clean minimal auth card supporting **Continue with Google** and **Email / Password** via Firebase Auth.

### 2. Main Workspace (`/`)
* **Top Navbar:** App brand (`LeadFit`), **"My Offer"** pill button (opens 3-field `OfferModal`), and User Profile / Sign Out.
* **Dual-Mode Search Hero:**
  * Mode Switcher Tabs: **`Single Company`** | **`Industry Surf`**
  * Input Box:
    * In *Single Company* mode: *"Enter a company name (e.g., Zoho, Razorpay, Linear)..."*
    * In *Industry Surf* mode: *"Enter an industry or niche (e.g., D2C coffee brands in India, AI HR startups)..."*
  * Primary CTA: **"Analyze"** / **"Surf Industry"** button.
  * If `users/{uid}/profile/offer` does not exist yet, show an inline quick-setup banner with a **"Fill Sample Offer"** 1-click button so new users can test immediately.
* **Results Area (Live Discovery Cards):**
  * Renders either the **1 deep Company Card** (Single Mode) or the **grid of 5–6 Company Cards** (Industry Mode).
  * **Card Anatomy:**
    * **Header:** Company Logo (with fallback initials), Name, `webId` badge, clickable Website icon, LinkedIn icon, **Instagram icon**, HQ, Founded Year, Employee Count, Funding/Stage.
    * **Market Standing Strip:** 1-line summary of where they stand in their industry.
    * **Founders & Leadership:** List of Founder/CEO rows with Name, Role, Copyable Email (`Public` green pill vs `Pattern Guess` amber pill), and **LinkedIn button** (opens direct URL if found, or falls back to `https://www.linkedin.com/search/results/people/?keywords={Name}+{CompanyName}`).
    * **Ideas, Requirements & Product Alignment:**
      * *Current Ideas & Focus* (bullets)
      * *Likely Requirements* (bullets)
      * *Alignment Box:* `Strong Fit` (emerald) / `Moderate Fit` (amber) / `Low Fit` (slate) + `0–100` score, *Why We Align*, *Potential Blockers*, and copyable *Suggested Pitch*.
    * **Card Actions:** Save to Workspace (auto-saved in Single Mode; 1-click Save or "Save All" in Industry Mode), Pipeline Status dropdown (`New`, `Contacted`, `Replied`, `Won`, `Lost`), Notes drawer, and Delete.
* **Saved Workspace Section ("How They All Stand"):**
  * Filterable grid/table of all saved cards in `users/{uid}/cards`, filterable by **Alignment Verdict**, **Industry**, and **Pipeline Status**, plus **Export CSV**.

### UX & Legal Footer
* Show clear step progress during searches (*"Discovering companies..." → "Reading websites & social links..." → "Analyzing founders & product alignment..."*).
* Footer disclaimer: *"Company data, social links, and contact patterns are gathered from public web sources and AI analysis. Verify contact details before outreach and comply with applicable privacy laws."*

---

## 7. Environment Variables & Secrets

**Worker Secrets (`wrangler secret put` or Vercel Env):**
```
GEMINI_API_KEY=                  # Free API key from Google AI Studio
FIREBASE_PROJECT_ID=             # Your Firebase project ID (for JWT verification)
ALLOWED_ORIGIN=                  # Your Firebase Hosting URL (e.g. https://your-app.web.app)
```

**Frontend `/web/.env`:**
```
VITE_FIREBASE_API_KEY=...
VITE_FIREBASE_AUTH_DOMAIN=...
VITE_FIREBASE_PROJECT_ID=...
VITE_FIREBASE_STORAGE_BUCKET=...
VITE_FIREBASE_MESSAGING_SENDER_ID=...
VITE_FIREBASE_APP_ID=...
VITE_WORKER_API_URL=http://localhost:8787   # Update to deployed Cloudflare/Vercel URL in prod
```

---

## 8. 7-Day Build Plan

| Day | Goal | Done when |
|-----|------|-----------|
| 1 | **Repo, Firebase & Auth:** Scaffold `/web` (Vite+React+TS+Tailwind) and `/worker` (Cloudflare Worker/Vercel). Configure Firebase Auth (Google + Email), Firestore rules, and protected routes. | User can sign in and access the workspace on Firebase Spark. |
| 2 | **Offer Profile & Card UI (Mock Data):** Build `OfferModal` (3 fields + sample offer button), `DualSearchHero`, and the complete `CompanyCard` component wired to realistic mock data. | Full card UI (stats, founders, email badges, LinkedIn/IG links, requirements, alignment) renders cleanly. |
| 3 | **Domain Resolver & Site Extractor:** Build `resolveDomain.ts` (Clearbit autocomplete) and `extractSite.ts` (HTML parsing for text, public emails, LinkedIn, and Instagram URLs). | Worker endpoint extracts real metadata, emails, and social links from any domain. |
| 4 | **Single-Company Gemini Endpoint (`POST /api/company`):** Wire `@google/genai` (`gemini-3.8-flash`) with `responseSchema` + Firebase JWT verification + Firestore card auto-save. | Searching 1 real company name generates and saves a complete live card. |
| 5 | **Industry Discovery Mode (`POST /api/industry`):** Build `searchIndustry.ts` + parallel `extractSite` + `gemini-3.5-flash-lite` batch extraction so users can surf an industry niche. | Searching an industry returns 5–6 live company cards in a grid. |
| 6 | **Saved Workspace & CSV Export:** Build `SavedGrid` ("How They All Stand") with filters (Verdict, Status, Search), notes, pipeline status updates, and CSV export. | Users can compare saved companies side-by-side and export to CSV. |
| 7 | **Hardening & Deploy:** Add daily lookup cap, error/empty states, disclaimer footer, deploy `/worker` to Cloudflare/Vercel and `/web` to Firebase Hosting. | Live production URL tested end-to-end with zero paid APIs. |

---

## 9. Vibe-Coding Prompts (Paste One at a Time, in Order)

> Prefix every prompt with: *"Read PROJECT.md. Only implement what this prompt asks. Keep TypeScript strict. After finishing, list the files you changed and how I can test it."*

**P1 – Scaffold & Firebase Auth**
```
Set up the repo per Section 3: Vite React TS app in /web with Tailwind CSS, Lucide icons, React Router, and Firebase JS SDK (Auth + Firestore), plus /worker for our backend API and firestore.rules from Section 4. Implement Google and Email/Password sign-in with protected routes.
```

**P2 – Offer Setup Modal & Full Card UI (Mock Data)**
```
Build the Navbar, OfferModal (3 fields saved to users/{uid}/profile/offer plus a 1-click sample offer button), DualSearchHero (Single Company vs Industry Surf toggle), and the complete CompanyCard component per Section 6 (stats, founder/CEO rows with email source badges and LinkedIn fallback search URLs, Instagram/LinkedIn icons, current ideas, likely requirements, alignment verdict/score, and suggested pitch). Wire to realistic mock data first.
```

**P3 – Worker Auth & Website/Social Extractor**
```
In /worker, implement Firebase ID token verification (verifyFirebase.ts), resolveDomain.ts (Clearbit free autocomplete), and extractSite.ts to fetch public pages (/, /about, /contact) and extract clean text, public emails, LinkedIn URLs, and Instagram URLs per Section 5.1.
```

**P4 – Single Company AI Endpoint (`POST /api/company`)**
```
Implement POST /api/company in /worker using @google/genai (gemini-3.8-flash) with strict JSON responseSchema and the grounded prompt from Section 5.3. Connect Single Company mode in DualSearchHero to this endpoint and auto-save returned cards to users/{uid}/cards/{webId}.
```

**P5 – Industry Discovery Endpoint (`POST /api/industry`)**
```
Implement searchIndustry.ts and POST /api/industry in /worker per Section 5.2: discover 5–6 matching company domains for an industry query, run extractSite in parallel, and generate CompanyCardData cards via gemini-3.5-flash-lite. Connect Industry Surf mode in the UI with "Save Card" and "Save All" actions.
```

**P6 – Saved Workspace ("How They All Stand") & CSV Export**
```
Build SavedGrid below the search area reading real-time from users/{uid}/cards, with search, filters (Alignment Verdict and Pipeline Status), pipeline status updates, notes editing, card deletion, and CSV export.
```

**P7 – Hardening & Deployment Setup**
```
Add daily lookup count tracking on users/{uid}, user-friendly loading/empty/error states, the footer disclaimer, and deployment configs for Firebase Hosting and Cloudflare Workers/Vercel.
```

---

## 10. Definition of Done (MVP)

- [ ] User signs in via Firebase Auth (Google or Email) and sets their 3-field product offer
- [ ] **Single Company Mode:** Entering 1 company name returns stats, founders/CEO, emails, LinkedIn, Instagram, current ideas, likely requirements, and an alignment score
- [ ] **Industry Surf Mode:** Entering an industry niche discovers 5–6 real companies and displays them as interactive cards
- [ ] Guessed emails are clearly labeled `"Pattern Guess"` vs `"Verified Public"`, and LinkedIn buttons always work (direct URL or pre-filled LinkedIn search fallback)
- [ ] Saved cards persist in Firestore so users can filter, track pipeline status, compare how companies stand, and export CSV
- [ ] Runs 100% on free tiers (Firebase Spark + Cloudflare/Vercel free + Google AI Studio free tier) with zero credit card required