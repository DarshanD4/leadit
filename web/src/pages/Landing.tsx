import {
  ArrowRight,
  Building2,
  CheckCircle2,
  Compass,
  FileSpreadsheet,
  Globe,
  ListChecks,
  Mail,
  MapPin,
  Phone,
  Send,
  ShieldCheck,
  Sparkles,
  Target,
  Users,
} from 'lucide-react';
import { Link } from 'react-router-dom';

const FEATURES = [
  {
    icon: Globe,
    title: 'Client Website URL → Instant ICP',
    description:
      'Paste any client website (such as profim360.com) or plain-English pitch. Leadit scrapes live pages to extract target industries, buyer roles, and value positioning automatically.',
    badge: 'Auto-ICP',
    cardTone: 'border-indigo-200 bg-white',
    iconTone: 'bg-indigo-100 text-indigo-700',
    badgeTone: 'bg-indigo-50 text-indigo-700',
  },
  {
    icon: MapPin,
    title: 'Strict City-Only Geography Lock',
    description:
      'Combine Google Maps and Google Search Pages 1–3 while locking results strictly inside your chosen city (like Coimbatore alone) so out-of-city noise stays filtered out.',
    badge: 'Local Precision',
    cardTone: 'border-emerald-200 bg-white',
    iconTone: 'bg-emerald-100 text-emerald-800',
    badgeTone: 'bg-emerald-50 text-emerald-800',
  },
  {
    icon: Users,
    title: 'Responsible Buyers, Phones & Emails',
    description:
      'Identify Plant Managers, Facility Heads, Operations Directors, and Founders with direct phone numbers, 5-tier verified/pattern emails, and LinkedIn profile links.',
    badge: 'Verified Contacts',
    cardTone: 'border-amber-200 bg-white',
    iconTone: 'bg-amber-100 text-amber-800',
    badgeTone: 'bg-amber-50 text-amber-800',
  },
  {
    icon: FileSpreadsheet,
    title: 'Outreach Studio & Google Sheets Sync',
    description:
      'Generate evidence-backed Cold Emails, LinkedIn DMs, and Call Scripts using your own sender identity, then sync leads two-way with Google Sheets or CSV.',
    badge: 'CRM Ready',
    cardTone: 'border-rose-200 bg-white',
    iconTone: 'bg-rose-100 text-rose-800',
    badgeTone: 'bg-rose-50 text-rose-800',
  },
];

const FUNNEL_STEPS = [
  { step: '01', title: 'Awareness & Hook', detail: 'Relevant industry or facility trigger observed directly from the prospect’s site.' },
  { step: '02', title: 'Responsibility Mapping', detail: 'Pinpoint the exact Plant, Facility, Operations, or Executive owner behind the decision.' },
  { step: '03', title: 'Pain & Gap Diagnosis', detail: 'Separate verified site facts from AI-reasoned operational or workflow gaps.' },
  { step: '04', title: 'Multi-Channel Outreach', detail: 'Launch coordinated Phone, Email, and LinkedIn touches signed with your real identity.' },
  { step: '05', title: 'Qualification Call', detail: 'Tailored discovery questions mapped to budget, urgency, and multi-site scope.' },
  { step: '06', title: 'Solution Demo & ROI', detail: 'Position the client’s exact product capabilities against the prospect’s operations.' },
  { step: '07', title: 'Objection & Pilot Close', detail: 'Anticipate blockers early and move straight into a structured pilot next step.' },
];

export function Landing() {
  return (
    <div className="flex min-h-screen flex-col overflow-x-hidden bg-slate-50 text-slate-900">
      {/* Top Header */}
      <header className="sticky top-0 z-30 border-b border-slate-200/90 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <Link to="/" className="flex items-center gap-2.5">
            <img
              src="/leadit-icon.png"
              alt="Leadit"
              className="h-9 w-9 rounded-xl border border-indigo-300/80 object-cover shadow-sm"
            />
            <div className="flex items-center gap-2">
              <span className="text-lg font-bold tracking-tight text-slate-900">Leadit</span>
              <span className="hidden rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600 sm:inline-block">
                Opportunity Intelligence
              </span>
            </div>
          </Link>

          <nav className="hidden items-center gap-6 text-xs font-semibold text-slate-600 md:flex">
            <a href="#features" className="hover:text-indigo-700">
              Capabilities
            </a>
            <a href="#funnel" className="hover:text-indigo-700">
              7-Step Funnel
            </a>
            <Link to="/legal" className="hover:text-indigo-700">
              Data Transparency
            </Link>
          </nav>

          <div className="flex items-center gap-2">
            <Link
              to="/login"
              className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
            >
              Sign in
            </Link>
            <Link
              to="/login"
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-indigo-700"
            >
              Open App
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* Hero */}
        <section className="mx-auto max-w-7xl px-4 pt-10 pb-12 sm:px-6 sm:pt-14 sm:pb-16">
          <div className="grid items-center gap-10 lg:grid-cols-12">
            <div className="space-y-5 lg:col-span-6">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-indigo-200 bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-800">
                <Sparkles className="h-3.5 w-3.5 text-indigo-600" />
                Client URL → Strict City Discovery → 7-Step Funnel
              </span>

              <h1 className="text-3xl font-bold tracking-tight text-slate-900 sm:text-5xl sm:leading-[1.12]">
                Don&apos;t just find leads. Find{' '}
                <span className="rounded-lg bg-indigo-100 px-2 py-0.5 text-indigo-900">
                  verified opportunities.
                </span>
              </h1>

              <p className="max-w-xl text-sm leading-relaxed text-slate-600 sm:text-base">
                Paste any client website, lock your search strictly to a city like Coimbatore, scrape
                live company pages for responsible decision-makers with phone numbers and emails, and
                build a custom <strong>7-step sales &amp; marketing funnel</strong> per account.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Link
                  to="/login"
                  className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700"
                >
                  Start Discovering Free
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <a
                  href="#funnel"
                  className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-5 py-3 text-sm font-semibold text-slate-800 transition hover:bg-slate-50"
                >
                  <ListChecks className="h-4 w-4 text-indigo-600" />
                  See 7-Step Funnel
                </a>
              </div>

              <div className="grid grid-cols-2 gap-2.5 pt-2 text-xs text-slate-600 sm:flex sm:flex-wrap sm:gap-4">
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-700" />
                  7-Factor Opportunity Score
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-700" />
                  Observed Facts vs. AI Hypotheses
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-700" />
                  Live Phone &amp; Email Provenance
                </span>
              </div>
            </div>

            {/* Live Intelligence Card Preview */}
            <div className="lg:col-span-6">
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-lg sm:p-6">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-100 text-indigo-800">
                      <Building2 className="h-5 w-5" />
                    </div>
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="text-base font-bold text-slate-900">
                          Coimbatore Precision Manufacturing
                        </h2>
                        <span className="rounded bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-800">
                          Coimbatore Only
                        </span>
                      </div>
                      <p className="text-xs text-slate-500">
                        Industrial Manufacturing · Multi-Site Plant Operations
                      </p>
                    </div>
                  </div>

                  <div className="flex shrink-0 flex-col items-center rounded-xl bg-emerald-600 px-3 py-1.5 text-center">
                    <span className="text-sm font-bold leading-none">88</span>
                    <span className="mt-0.5 text-[9px] font-semibold uppercase tracking-wide">
                      High
                    </span>
                  </div>
                </div>

                <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                    <span className="font-semibold uppercase tracking-wide text-slate-500">
                      Responsible Decision-Maker
                    </span>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1 rounded-md bg-emerald-50 px-2 py-0.5 font-medium text-emerald-800 ring-1 ring-emerald-200">
                        <Phone className="h-3 w-3" />
                        +91 422 424 xxxx
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-md bg-white px-2 py-0.5 font-medium text-slate-700 ring-1 ring-slate-200">
                        <Mail className="h-3 w-3 text-indigo-600" />
                        Verified Public
                      </span>
                    </div>
                  </div>
                  <div className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-lg bg-white px-3 py-2 text-xs ring-1 ring-slate-200/80">
                    <div>
                      <span className="mr-1.5 rounded bg-indigo-100 px-1.5 py-0.5 text-[9px] font-bold uppercase text-indigo-800">
                        Primary Buyer
                      </span>
                      <span className="font-semibold text-slate-900">Senior Plant Manager</span>
                      <span className="text-slate-500"> · Facilities &amp; Operations</span>
                    </div>
                    <span className="rounded bg-amber-50 px-2 py-0.5 text-[10px] font-medium text-amber-800">
                      Matched ICP Role
                    </span>
                  </div>
                </div>

                <div className="mt-3 rounded-xl border border-indigo-200 bg-indigo-50/50 p-3 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 font-bold text-indigo-950">
                      <ListChecks className="h-3.5 w-3.5 text-indigo-700" />
                      7-Step Sales &amp; Marketing Funnel
                    </span>
                    <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-semibold text-indigo-700 ring-1 ring-indigo-200">
                      Tailored Playbook
                    </span>
                  </div>
                  <div className="mt-2 grid gap-1.5 sm:grid-cols-2">
                    <div className="rounded-lg bg-white px-2.5 py-1.5 text-[11px] ring-1 ring-indigo-100">
                      <strong>1. Hook:</strong> Cite active plant expansion &amp; energy goals
                    </div>
                    <div className="rounded-lg bg-white px-2.5 py-1.5 text-[11px] ring-1 ring-indigo-100">
                      <strong>4. Reachout:</strong> Direct `+91 422` call + LinkedIn DM
                    </div>
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs">
                  <span className="inline-flex items-center gap-1 text-slate-500">
                    <ShieldCheck className="h-3.5 w-3.5 text-emerald-700" />
                    Facts linked directly to scraped source URLs
                  </span>
                  <Link
                    to="/login"
                    className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700"
                  >
                    <Send className="h-3 w-3" />
                    Try Live Now
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Capabilities */}
        <section id="features" className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
          <div className="max-w-2xl">
            <span className="text-xs font-bold uppercase tracking-wider text-indigo-700">
              Built for Modern B2B Prospecting
            </span>
            <h2 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">
              Everything you need from client URL to closed meeting
            </h2>
          </div>

          <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {FEATURES.map((item) => {
              const Icon = item.icon;
              return (
                <article
                  key={item.title}
                  className={`flex flex-col justify-between rounded-2xl border p-5 ${item.cardTone}`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <div
                        className={`flex h-10 w-10 items-center justify-center rounded-xl ${item.iconTone}`}
                      >
                        <Icon className="h-5 w-5" />
                      </div>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${item.badgeTone}`}
                      >
                        {item.badge}
                      </span>
                    </div>
                    <h3 className="mt-4 text-sm font-bold text-slate-900">{item.title}</h3>
                    <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                      {item.description}
                    </p>
                  </div>
                </article>
              );
            })}
          </div>
        </section>

        {/* 7-Step Sales & Marketing Funnel */}
        <section id="funnel" className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800 ring-1 ring-amber-200">
                  <Target className="h-3.5 w-3.5" />
                  7-Step Strategy Engine
                </span>
                <h2 className="mt-2 text-2xl font-bold text-slate-900">
                  Structured 7-Step Sales &amp; Marketing Funnel on Every Card
                </h2>
                <p className="mt-1 text-xs text-slate-500 sm:text-sm">
                  Every discovered company includes a custom 7-step playbook tailored to its industry,
                  location, and responsible buyer.
                </p>
              </div>
              <Link
                to="/login"
                className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
              >
                <Compass className="h-3.5 w-3.5" />
                Build Your First Funnel
              </Link>
            </div>

            <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {FUNNEL_STEPS.map((s) => (
                <div
                  key={s.step}
                  className="rounded-xl border border-slate-200 bg-slate-50 p-3.5"
                >
                  <span className="inline-block rounded-md bg-indigo-100 px-2 py-0.5 text-[11px] font-bold text-indigo-800">
                    Step {s.step}
                  </span>
                  <h3 className="mt-2 text-xs font-bold text-slate-900">{s.title}</h3>
                  <p className="mt-1 text-[11px] leading-relaxed text-slate-600">{s.detail}</p>
                </div>
              ))}
              <div className="flex flex-col justify-between rounded-xl border border-indigo-200 bg-indigo-50/70 p-3.5">
                <div>
                  <span className="inline-block rounded-md bg-emerald-100 px-2 py-0.5 text-[11px] font-bold text-emerald-800">
                    Ready to Start
                  </span>
                  <h3 className="mt-2 text-xs font-bold text-slate-900">
                    Sync to Pipeline &amp; Sheets
                  </h3>
                  <p className="mt-1 text-[11px] leading-relaxed text-slate-600">
                    Save top leads, track stages, export CSV, or push straight to Google Sheets.
                  </p>
                </div>
                <Link
                  to="/login"
                  className="mt-3 inline-flex items-center gap-1 text-xs font-bold text-indigo-700 hover:underline"
                >
                  Sign in with Google
                  <ArrowRight className="h-3 w-3" />
                </Link>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-200 bg-white px-4 py-6 text-center text-xs text-slate-500 sm:px-6">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-2 sm:flex-row">
          <span className="font-semibold text-slate-700">
            Leadit — AI Lead &amp; Opportunity Intelligence
          </span>
          <div className="flex items-center gap-4">
            <Link to="/login" className="font-medium text-indigo-600 hover:underline">
              Sign In / Open Workspace
            </Link>
            <Link to="/legal" className="font-medium text-indigo-600 hover:underline">
              Data &amp; Privacy Notes
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
