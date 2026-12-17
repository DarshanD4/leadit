# Leadit — AI Lead & Opportunity Intelligence Platform

> *"Don't just find leads. Find opportunities."*

Leadit is a full-stack B2B opportunity discovery and sales-strategy platform powered by React, TypeScript, Firebase, Cloudflare Workers, Google Gemini, and Serper. Enter a client website or business description once—Leadit builds a role-aware Ideal Customer Profile (ICP), discovers companies locked to a target city and country, identifies decision-makers with contact details, scores fit across 7 factors, and generates a tailored 7-step sales & marketing funnel plus outreach drafts.

* **Live Web App (Vercel):** https://leadit-kappa.vercel.app/
* **Backend API (Cloudflare Workers):** https://leadit-worker.leadit-ai.workers.dev
* **GitHub Repository:** https://github.com/DarshanD4/leadit

---

## High-Level Architecture

```mermaid
flowchart LR
    U[User / Client Pitch or URL] --> UI[React Web App on Vercel]
    UI --> FB[Firebase Auth & Cloud Firestore]
    UI --> W[Cloudflare Worker API]
    W --> S[Serper Search & Maps + Live HTML Scraper]
    S --> AI[Google Gemini Flash-Lite]
    AI -->|NDJSON Stream| UI
    UI --> GS[Google Sheets Sync & CSV Export]
```

---

## Core Features

1. **Client URL / Plain-English ICP Builder (`POST /api/icp`):** Paste a client website URL (e.g. `https://www.profim360.com/`) or description to generate target industries, priority buyer roles, buying signals, and exclusions.
2. **Strict City-Only Discovery (`POST /api/company`, `POST /api/industry`):** Combines Google Maps and Google Search with strict city-level filtering and real-time progress counters (`Domains`, `Sites Scraped`, `Pages Read`, `Emails Found`, `Phones Found`, `Cards Ready`).
3. **Decision-Makers, Phones & Email Provenance:** Extracts named role holders alongside verified phone numbers (`tel:`, `+91`, Maps numbers), public/pattern emails, and LinkedIn links.
4. **7-Factor Score & 7-Step Sales Funnel:** Computes a 0–100 fit score, separates Observed Facts from AI Hypotheses, and generates an actionable 7-step sales & marketing funnel per account.
5. **Outreach Studio & CRM Sync:** Drafts personalized Cold Emails, LinkedIn DMs, and Call Scripts using the signed-in user's identity, with Cloud Firestore persistence (`users/{uid}`), CSV export, and two-way Google Sheets sync.

---

## Tech Stack & APIs Used

* **Frontend (`/web`):** React 19, TypeScript, Vite, Tailwind CSS v4, React Router, `react-hook-form`, `zod`, Firebase JS SDK
* **Backend (`/worker`):** Cloudflare Workers (`wrangler`), TypeScript, `cheerio`, `@google/genai`, Web Crypto RS256, Cloudflare Cache API
* **APIs & Services:**
  * **Google Gemini API (`GEMINI_API_KEY`):** ICP extraction, scoring, funnel generation, and outreach drafting (`gemini-3.5-flash-lite` / `3.1-flash-lite`).
  * **Serper.dev API (`SERPER_API_KEY`):** Local business Maps discovery, Google Search, and contact enrichment.
  * **Firebase Auth & Cloud Firestore (`VITE_FIREBASE_*`, `FIREBASE_PROJECT_ID`):** User authentication and isolated per-user storage.
  * **Google Sheets API v4:** Two-way OAuth sheet sync and import.
  * **Clearbit Autocomplete & Google Favicons:** Domain resolution and company icons.

---

## Project Structure

```text
/
├─ firebase.json                  # Firestore config
├─ firestore.rules                # Owner-only Firestore security rules
├─ firestore.indexes.json
├─ worker/                        # Cloudflare Worker backend
│  ├─ wrangler.toml
│  ├─ .dev.vars.example
│  └─ src/
│     ├─ index.ts
│     ├─ auth/verifyFirebase.ts
│     ├─ cache/edgeCache.ts
│     ├─ discovery/
│     └─ llm/
└─ web/                           # React frontend
   ├─ vercel.json
   ├─ index.html
   ├─ .env.example
   ├─ public/                     # App icon & favicons
   └─ src/
      ├─ index.css
      ├─ lib/
      ├─ hooks/
      ├─ pages/
      └─ components/
```

---

## Running Locally & Deploying

Real secret files (`web/.env` and `worker/.dev.vars`) are ignored by `.gitignore` and never committed to Git.

### 1. Local Environment Setup
```powershell
Copy-Item worker\.dev.vars.example worker\.dev.vars
Copy-Item web\.env.example web\.env
```
* **`worker/.dev.vars`:** Set `GEMINI_API_KEY`, `SERPER_API_KEY`, `FIREBASE_PROJECT_ID`, and `ALLOWED_ORIGIN=http://localhost:5173`.
* **`web/.env`:** Set `VITE_FIREBASE_*` values from Firebase Console and `VITE_WORKER_API_URL=http://localhost:8787`.

### 2. Start Local Servers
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

### 3. Production Deployment
```powershell
# Deploy Firestore rules
firebase deploy --only firestore

# Set Worker secrets and deploy to Cloudflare Workers
cd worker
npx wrangler secret put GEMINI_API_KEY
npx wrangler secret put SERPER_API_KEY
npx wrangler deploy
```
For the frontend, import `/web` in Vercel (`npm run build` → `dist`), set `VITE_FIREBASE_*` and `VITE_WORKER_API_URL=https://leadit-worker.leadit-ai.workers.dev`, and ensure your Vercel domain is listed in `ALLOWED_ORIGIN` ([worker/wrangler.toml](worker/wrangler.toml)) and Firebase **Authorized domains**.
