# Leadit — AI Lead & Opportunity Intelligence Platform

> *"Don't just find leads. Find opportunities."*

Leadit is a full-stack B2B opportunity discovery and intelligence platform built on a **$0 / low-cost scalable stack** (React + TypeScript + Firebase + Cloudflare Workers + Google Gemini + Serper). You describe what you sell in plain English once—Leadit builds your role-aware Ideal Customer Profile (ICP), discovers matching companies by niche and **City / Country**, scrapes their live websites (`/`, `/about`, `/contact`, `/careers`), identifies role-matched decision-makers, computes a transparent **7-factor opportunity score**, separates **Observed Facts** from **AI Hypotheses**, and drafts evidence-backed outreach across **Email, LinkedIn, and Phone**.

---

## How Everything Works Together (Architecture)

```mermaid
flowchart LR
    B[Plain-English Business Pitch] -->|/api/icp| G0[Gemini ICP Builder]
    G0 --> ICP[(Structured ICP + Buyer Roles)]

    U[Search Query + City/Country + Mode] --> W[Cloudflare Worker API]
    ICP --> W
    W --> AUTH[Firebase RS256 Auth Check]

    AUTH -->|Single Company| D1[Clearbit + Serper + Canonical URL]
    AUTH -->|Industry Surf| D2[Serper Google Maps + Search Pages 1-3]

    D1 & D2 --> SCRAPE[Smart HTML Scraper: /, /about, /contact, /careers + Serper SPA Enrichment]
    SCRAPE --> G1[Gemini 7-Factor Scoring, Role Ranking & Facts Extraction]
    G1 -->|NDJSON Stream| UI[Live Opportunity Cards + Telemetry Strip]

    UI -->|/api/outreach| G2[Outreach Studio: Email / LinkedIn / Call Script]
    UI --> FS[(Cloud Firestore: users/uid/cards, profiles, campaigns)]
    UI --> GS[Two-Way Google Sheets Sync & CSV Export]
    UI -->|Feedback Chips| ICP
```

---

## Core Capabilities Built

1. **Natural-Language Business-to-ICP Builder (`POST /api/icp`)**
   * Enter a plain-English business pitch (or click **Load Sample ICP**) and Gemini converts it into an editable ICP with **Target Industries**, **Company Size**, **Priority Buyer Roles** (e.g., *Head of BIM*, *Marketing Head*, *CTO*, *Operations Head*), **Buying Signals to Watch**, and **Exclusions**.
2. **Dual-Mode Discovery with City & Country Targeting**
   * **Single Company Deep Dive (`POST /api/company`):** Resolves company names or domains (e.g., `Archiot` → `https://www.archiot.in/`), crawls `/`, `/about` (including custom routes like `/about-archiot` or `/pages/about-us`), `/contact`, and `/careers`, enriches JS-rendered sites from Google's index, and auto-saves the card with pre-generated Outreach Studio drafts.
   * **Industry / ICP Surf (`POST /api/industry`):** Combines **Google Maps** (verified local businesses, addresses, and phone numbers) with **Google Search Pages 1, 2, and 3**, filters out directories/blogs/news/academic papers, and streams up to 9 categorized opportunity cards in real time.
3. **Real-Time Scraper Telemetry**
   * Live counter strip displays **Domains**, **Sites Scraped**, **Pages Read**, **Emails Found**, **Social Links**, **Cards Ready**, **Cache Hits**, and **Elapsed Time** for every run.
4. **Role-Aware Decision-Makers & 5-Tier Email Provenance**
   * Prioritizes contacts matching your ICP's **Priority Buyer Roles** as **Primary Buyer** vs. **Secondary**, explains *why* each role was selected, labels emails across 5 tiers (`Verified Public`, `Enriched`, `Verified`, `Pattern Guess`, `Not Found`), and pairs every leader with a direct `linkedin.com/in/...` URL or pre-filled LinkedIn People Search link.
5. **Transparent 7-Factor Opportunity Score (`0–100`) & Observed Facts**
   * Expandable 7-factor breakdown: **Industry** (`0–20`), **Size** (`0–10`), **Problem** (`0–25`), **Buyer** (`0–15`), **Contact** (`0–10`), **Signal** (`0–15`), and **Online** (`0–5`), mapped to `High` / `Medium` / `Low` priority tiers.
   * **Observed Facts** (each with category badge, clickable source URL, and observation date) are strictly separated from **AI Hypotheses**.
6. **Outreach Studio (`POST /api/outreach`)**
   * Slide-over drawer on every card with editable **Cold Email**, **LinkedIn DM**, and **Call Script** drafts, **Research Facts Used** citations, and a custom **Tailor / Regenerate** prompt box.
7. **CRM Workspace, Feedback Learning Loop, Profile & Google Sheets Sync**
   * **Saved Workspace ("How They All Stand"):** Real-time Firestore persistence with multi-token search, Priority/Industry/Stage filters (`Discovered → Qualified → Contacted → Replied → Meeting → Customer / Lost`), `Next Action` & notes, **Find Similar** follow-up discovery, and **Recent** campaign history chips.
   * **1-Click Feedback Loop:** Feedback chips (*Good Lead, Wrong Fit, Wrong Role, Replied, Converted*) log preferences back into `offerProfile.feedbackSummary` to sharpen future scoring.
   * **Two-Way Google Sheets Sync & CSV Export:** Create or update a live Google Sheet via OAuth, copy TSV rows for `Ctrl+V`, or import rows from a Google Sheet URL directly into cards.
   * **Profile Page (`/profile`):** Manage display name, edit your Offer/ICP, check daily lookup quota (`25/day`), and save a default Google Sheet URL.

---

## How We Built It & Solved Real-World Challenges

Building a live web intelligence app against real websites surfaced several practical challenges—here is how each one was diagnosed and solved:

| Challenge Discovered During Testing | Root Cause | Solution Implemented |
|---|---|---|
| **Industry discovery returned 0 results** | Keyless `html.duckduckgo.com` returned HTTP `202` bot-anomaly challenges. | Integrated **Serper Google Search (Pages 1–3)** and **Serper Google Maps**, plus a Gemini + live-site-verification fallback when no search key is set. |
| **Off-topic academic & news results** (e.g., *ResearchGate* / *Indiatimes* appearing for `"mobile phones"`) | Web search matched academic survey PDFs and news articles mentioning the city and keyword. | Expanded `BLOCKED_ROOT_DOMAINS`, blocked `.pdf` / journal patterns, prioritized Google Maps for local searches, and added an AI `isRelevantToIndustry` filter in the schema. |
| **Wix / JS-heavy sites returned `0` body text** (e.g., `archiot.in` had `1.56 MB` of `<head>` scripts before `<body>`) | A `150 KB` HTML cap truncated the response mid-`<head>`, missing `/about-archiot`, `info@archiot.in`, and `linkedin.com/company/archiot`. | Raised `deepMode` HTML cap to `3 MB`, tracked redirect-resolved canonical URLs (`https://www.archiot.in/`), dynamically discovered `/about*` & `/careers*` links, and added `site:{domain}` + `"@{domain}"` Google-index enrichment. |
| **Telemetry emails & wrong LinkedIn matches** | Wix injected `@sentry-next.wixpress.com` IDs; LinkedIn company snippets matched sidebar *"Similar pages"* or non-executive staff. | Filtered telemetry/non-TLD emails, stripped legal suffixes (`Pvt Ltd`), verified LinkedIn company matches by title/slug, enforced `linkedin.com/in/` for people, and filtered generic placeholder names. |
| **Slow batch UX & `503` model spikes** | `gemini-3.8-flash` hit `503 UNAVAILABLE` under load, and waiting for 9 sites sequentially took >15s before rendering anything. | Added a `14s` timeout + automatic fallback chain (`gemini-3.5-flash-lite` → `3.6-flash` → `3.7-flash` → `3.8-flash`), Cloudflare Cache + TTL caching (`edgeCache.ts`), and NDJSON micro-batch streaming. |
| **Save Offer button hanging on Firestore** | `firestore.googleapis.com` and the `(default)` database hadn't been initialized on the new Firebase project. | Enabled Firestore, deployed user-scoped `firestore.rules`, and added instant `localStorage` persistence + timeouts across hooks. |

---

## Tech Stack & Project Structure

* **Frontend (`/web`):** React 19, TypeScript, Vite, Tailwind CSS v4, React Router, Lucide Icons, `react-hook-form` + `zod`, Firebase JS SDK (`firebase/auth`, `firebase/firestore`)
* **Backend (`/worker`):** Cloudflare Workers (`wrangler`), TypeScript, Web Crypto RS256 Firebase JWT verification, `cheerio`, `@google/genai`, Cloudflare Cache API
* **Database & Hosting Config:** `firebase.json`, `firestore.rules`, `firestore.indexes.json`

```text
/
├─ firebase.json                  # Firebase Hosting + Firestore config
├─ firestore.rules                # Scoped rules: users/{uid} (profiles, campaigns, cards)
├─ firestore.indexes.json
├─ Leadit_Pitch_Deck.pptx         # 10-slide project pitch deck
├─ worker/                        # Cloudflare Worker API backend
│  ├─ wrangler.toml               # Worker config + ALLOWED_ORIGIN (Firebase & Vercel)
│  ├─ .dev.vars.example
│  └─ src/
│     ├─ index.ts                 # /api/icp, /api/company, /api/industry, /api/outreach, /api/health
│     ├─ auth/verifyFirebase.ts   # RS256 Firebase ID token verification
│     ├─ cache/edgeCache.ts       # Memory + Cloudflare Cache API TTL caching
│     ├─ discovery/
│     │  ├─ resolveDomain.ts      # Clearbit + Serper domain resolution
│     │  ├─ searchIndustry.ts     # Serper Maps + Search Pages 1-3 + filtering
│     │  └─ extractSite.ts        # /, /about, /contact, /careers scraper + Serper enrichment
│     └─ llm/
│        ├─ gemini.ts             # Structured schemas + model fallback chain
│        └─ prompts.ts            # ICP builder, 7-factor scoring, & outreach prompts
└─ web/                           # React frontend
   ├─ vercel.json                 # Vercel SPA rewrite rules for React Router
   ├─ index.html                  # App title + Leadit SVG/PNG browser tab favicons
   ├─ .env.example
   ├─ public/                     # Custom Leadit app icon & favicons (leadit-icon.png, favicon.svg, favicon.png)
   └─ src/
      ├─ index.css                # Locked Cloud Lavender 4-pastel palette + elevated field depth
      ├─ lib/                     # firebase.ts, api.ts (NDJSON stream), csv.ts, googleSheets.ts, types.ts
      ├─ hooks/                   # useAuth.tsx, useOfferProfile.ts, useSavedCards.ts, useCampaigns.ts, useDailyQuota.ts, useSenderIdentity.ts
      ├─ pages/                   # Login.tsx, Workspace.tsx, Profile.tsx, Legal.tsx
      └─ components/              # Navbar, OfferModal, DualSearchHero, CompanyCard, OutreachDrawer, SavedGrid, GoogleSheetsModal, CardDetailModal
```

---

## APIs Used

| API / Service | Purpose | Auth / Key | Where Used |
|---|---|---|---|
| **Google Gemini API** (`@google/genai`) | Natural-language ICP builder, 7-factor opportunity scoring, outreach drafting, and AI domain fallback (`gemini-3.5-flash-lite` → `3.8-flash` fallback chain) | `GEMINI_API_KEY` (required) | [gemini.ts](worker/src/llm/gemini.ts) |
| **Serper.dev Search & Maps API** | Google Maps business discovery, Google Search Pages 1–3, and `site:` / LinkedIn / email enrichment | `SERPER_API_KEY` (recommended) | [searchIndustry.ts](worker/src/discovery/searchIndustry.ts), [extractSite.ts](worker/src/discovery/extractSite.ts) |
| **Google Custom Search JSON API** | Optional fallback web discovery when Serper is unavailable | `GOOGLE_CSE_API_KEY`, `GOOGLE_CSE_CX` (optional) | [searchIndustry.ts](worker/src/discovery/searchIndustry.ts) |
| **Tavily Search API** | Optional fallback web discovery | `TAVILY_API_KEY` (optional) | [searchIndustry.ts](worker/src/discovery/searchIndustry.ts) |
| **Firebase Auth & Cloud Firestore** | User sign-in (Google / Email), per-user database (`users/{uid}`), and ID token verification via Google RS256 JWKs | `VITE_FIREBASE_*` (frontend), `FIREBASE_PROJECT_ID` (worker) | [firebase.ts](web/src/lib/firebase.ts), [verifyFirebase.ts](worker/src/auth/verifyFirebase.ts) |
| **Google Sheets API v4** | OAuth two-way sync (create/update/import private sheets) & public CSV URL import | Firebase Google OAuth (`spreadsheets` scope) | [googleSheets.ts](web/src/lib/googleSheets.ts) |
| **Clearbit Autocomplete & Google Favicons** | Company name-to-domain resolution and favicon logo fallback | Keyless (public endpoints) | [resolveDomain.ts](worker/src/discovery/resolveDomain.ts) |
| **Public Web HTML Fetch (`LeaditBot/1.0`)** | Live crawling of `/`, `/about*`, `/contact`, and `/careers` | Keyless (public HTTP) | [extractSite.ts](worker/src/discovery/extractSite.ts) |
| **Leadit Worker API** | Edge REST/NDJSON endpoints: `/api/health`, `/api/icp`, `/api/company`, `/api/industry`, `/api/outreach` | Firebase Bearer JWT (`VITE_WORKER_API_URL`) | [worker/src/index.ts](worker/src/index.ts), [api.ts](web/src/lib/api.ts) |

---

## Running Locally & Deploying

> **Secrets & `.gitignore`:** Real API key files (`web/.env` and `worker/.dev.vars`) are ignored by `.gitignore` and never committed to Git. Copy the tracked `.example` templates locally, and configure production keys via Cloudflare Worker secrets and CI/local build env vars.

### 1. Environment Variables (From Templates)
```powershell
# Copy templates (ignored by git once copied)
Copy-Item worker\.dev.vars.example worker\.dev.vars
Copy-Item web\.env.example web\.env
```

* **`worker/.dev.vars`** (see [worker/.dev.vars.example](worker/.dev.vars.example)):
  ```env
  GEMINI_API_KEY=your_google_ai_studio_key
  FIREBASE_PROJECT_ID=leadfit-a84e5
  ALLOWED_ORIGIN=http://localhost:5173
  SERPER_API_KEY=your_serper_api_key
  # Optional fallbacks:
  # GOOGLE_CSE_API_KEY=
  # GOOGLE_CSE_CX=
  # TAVILY_API_KEY=
  ```
* **`web/.env`** (see [web/.env.example](web/.env.example)):
  ```env
  VITE_FIREBASE_API_KEY=...
  VITE_FIREBASE_AUTH_DOMAIN=...
  VITE_FIREBASE_PROJECT_ID=...
  VITE_FIREBASE_STORAGE_BUCKET=...
  VITE_FIREBASE_MESSAGING_SENDER_ID=...
  VITE_FIREBASE_APP_ID=...
  VITE_WORKER_API_URL=http://localhost:8787
  ```

### 2. Local Development
```powershell
# Terminal 1 — Backend Worker (http://localhost:8787)
cd worker
npm install
npm run dev

# Terminal 2 — Frontend Web App (http://localhost:5173)
cd web
npm install
npm run dev
```

### 3. Production Deployment (Cloudflare Workers + Vercel / Firebase Hosting)

* **Live Frontend (Vercel):** `https://leadit-kappa.vercel.app`
* **Live Backend API (Cloudflare Workers):** `https://leadit-worker.leadit-ai.workers.dev`

```powershell
# 1. Deploy Firestore security rules & indexes
firebase deploy --only firestore

# 2. Store Worker API keys in Cloudflare Secrets, then deploy
cd worker
npx wrangler secret put GEMINI_API_KEY
npx wrangler secret put SERPER_API_KEY
npx wrangler deploy
```

#### Deploying Frontend on Vercel (`web/`)
1. Import the repository in Vercel with **Root Directory** set to `web` and **Framework Preset** `Vite` (`Build Command`: `npm run build`, `Output Directory`: `dist`).
2. [web/vercel.json](web/vercel.json) handles SPA client-side route rewrites (`/login`, `/profile`, `/legal` → `/index.html`).
3. Set Vercel Environment Variables from `web/.env` plus:
   * `VITE_WORKER_API_URL=https://leadit-worker.leadit-ai.workers.dev`
4. Ensure your Vercel domain is listed in `ALLOWED_ORIGIN` inside [worker/wrangler.toml](worker/wrangler.toml) and added under **Firebase Console → Authentication → Settings → Authorized domains**.

#### Alternative: Firebase Hosting
```powershell
cd web
npm run build
cd ..
firebase deploy --only hosting
```

---

## Summary of Recent Changes

* **Rebranded Application to Leadit:** Updated UI branding (`Navbar`, `Login`, `Legal`, `Profile`, `DualSearchHero`), HTML `<title>`, package names (`leadit-web`, `leadit-worker`), Worker health service ID (`leadit-worker`), edge cache host (`leadit-cache.internal`), scraper user agent (`LeaditBot/1.0`), CSV export filename (`leadit-companies-YYYY-MM-DD.csv`), and Google Sheet titles—while preserving backward-compatible `localStorage` fallback reads and the existing `leadfit-a84e5` Firebase project ID.
* **Pitch Deck Added:** Created [Leadit_Pitch_Deck.pptx](Leadit_Pitch_Deck.pptx) (10-slide widescreen deck covering the problem, 7-step pipeline, dual-mode discovery, 7-factor scoring, Outreach Studio, CRM/Sheets sync, $0 stack architecture, and engineering challenges solved).
* **Secrets & Git Hardening:** Expanded [.gitignore](.gitignore) to exclude `.env`, `.dev.vars`, `*.pem`, `*.key`, `*service-account*.json`, `*credentials*.json`, and Office temp lock files (`~$*`) while keeping `.env.example` and `.dev.vars.example` templates tracked; documented all APIs and setup steps.
* **Cloudflare Worker & Vercel Deployment:** Deployed `leadit-worker` to `https://leadit-worker.leadit-ai.workers.dev` with `GEMINI_API_KEY` and `SERPER_API_KEY` stored as Wrangler secrets, added [web/vercel.json](web/vercel.json) SPA rewrites, and configured CORS in [worker/wrangler.toml](worker/wrangler.toml) for `https://leadit-kappa.vercel.app`.
* **Locked Cloud Lavender 4-Pastel UI & Elevated Fields:** Standardized the entire app on a single non-customizable Apollo-inspired 4-pastel palette (`Cloud Lavender #C2B4F7`, `Sage Mint #BDE6CE`, `Apollo Butter #F7E17F`, and `Blush Peach #FDE0D4` on `#F3F1FA`) in [web/src/index.css](web/src/index.css), adding elevated borders, focus rings, and depth shadows to all inputs, selects, and cards.
* **Custom Leadit App Icon & Browser Tab Favicons:** Generated and added [web/public/leadit-icon.png](web/public/leadit-icon.png), [web/public/favicon.png](web/public/favicon.png), and [web/public/favicon.svg](web/public/favicon.svg), wired into [web/index.html](web/index.html) (replacing the generic globe tab icon) and rendered inside [Navbar.tsx](web/src/components/Navbar.tsx) and [Login.tsx](web/src/pages/Login.tsx).
* **User-Based Outreach Identity:** Wired signed-in user names and emails into [useSenderIdentity.ts](web/src/hooks/useSenderIdentity.ts), [OutreachDrawer.tsx](web/src/components/OutreachDrawer.tsx) (with inline sender editing and `mailto:` launch), and [Profile.tsx](web/src/pages/Profile.tsx).
