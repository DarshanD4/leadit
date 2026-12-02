import { zodResolver } from '@hookform/resolvers/zod';
import { updateProfile } from 'firebase/auth';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import {
  ArrowLeft,
  CheckCircle2,
  FileSpreadsheet,
  Loader2,
  Mail,
  Send,
  ShieldCheck,
  Sparkles,
  Target,
  User as UserIcon,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link } from 'react-router-dom';
import { z } from 'zod';
import { Navbar } from '../components/Navbar';
import { useAuth } from '../hooks/useAuth';
import { useDailyQuota } from '../hooks/useDailyQuota';
import { SAMPLE_OFFER, useOfferProfile } from '../hooks/useOfferProfile';
import { normalizePipelineStatus, useSavedCards } from '../hooks/useSavedCards';
import { useSenderIdentity } from '../hooks/useSenderIdentity';
import { db } from '../lib/firebase';
import { OfferProfile } from '../lib/types';

const offerSchema = z.object({
  productName: z.string().trim().min(2, 'Enter your product or service name'),
  whatWeSell: z.string().trim().min(3, 'Describe what you sell'),
  problemsSolved: z.string().trim().min(3, 'List at least one problem you solve'),
  idealCustomer: z.string().trim().min(2, 'Describe your ideal customer'),
});

export function Profile() {
  const { user, logout } = useAuth();
  const { offerProfile, syncWarning, saveOfferProfile } = useOfferProfile(user?.uid);
  const { savedCards } = useSavedCards(user?.uid);
  const { dailyCount, dailyLimit } = useDailyQuota(user?.uid);
  const { senderName, senderEmail, saveSenderIdentity } = useSenderIdentity(user);

  const [displayName, setDisplayName] = useState(user?.displayName || '');
  const [savingAccount, setSavingAccount] = useState(false);
  const [accountSaved, setAccountSaved] = useState(false);

  const [outreachSenderName, setOutreachSenderName] = useState(senderName);
  const [outreachSenderEmail, setOutreachSenderEmail] = useState(senderEmail);
  const [savingSender, setSavingSender] = useState(false);
  const [senderSaved, setSenderSaved] = useState(false);

  const [savingOffer, setSavingOffer] = useState(false);
  const [offerSaved, setOfferSaved] = useState(false);
  const [offerError, setOfferError] = useState<string | null>(null);

  const [sheetUrl, setSheetUrl] = useState(
    () => localStorage.getItem('leadit_sheet_url') || localStorage.getItem('leadfit_sheet_url') || ''
  );
  const [sheetSaved, setSheetSaved] = useState(false);

  useEffect(() => {
    setDisplayName(user?.displayName || '');
  }, [user?.displayName]);

  useEffect(() => {
    setOutreachSenderName(senderName);
    setOutreachSenderEmail(senderEmail);
  }, [senderName, senderEmail]);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<OfferProfile>({
    resolver: zodResolver(offerSchema),
    defaultValues: {
      productName: offerProfile?.productName || '',
      whatWeSell: offerProfile?.whatWeSell || '',
      problemsSolved: offerProfile?.problemsSolved || '',
      idealCustomer: offerProfile?.idealCustomer || '',
    },
  });

  useEffect(() => {
    if (offerProfile) {
      reset({
        productName: offerProfile.productName,
        whatWeSell: offerProfile.whatWeSell,
        problemsSolved: offerProfile.problemsSolved,
        idealCustomer: offerProfile.idealCustomer,
      });
    }
  }, [offerProfile, reset]);

  const stats = useMemo(() => {
    const strong = savedCards.filter(
      (c) => c.strategyAndAlignment.alignmentVerdict === 'Strong Fit'
    ).length;
    const moderate = savedCards.filter(
      (c) => c.strategyAndAlignment.alignmentVerdict === 'Moderate Fit'
    ).length;
    const contacted = savedCards.filter(
      (c) => normalizePipelineStatus(c.pipelineStatus) !== 'Discovered'
    ).length;
    return { strong, moderate, contacted };
  }, [savedCards]);

  const handleSaveAccount = async () => {
    if (!user || !displayName.trim()) return;
    setSavingAccount(true);
    setAccountSaved(false);
    try {
      await updateProfile(user, { displayName: displayName.trim() });
      await user.getIdToken(true);
      await Promise.race([
        setDoc(
          doc(db, 'users', user.uid),
          {
            displayName: displayName.trim(),
            email: user.email || '',
            updatedAt: serverTimestamp(),
          },
          { merge: true }
        ),
        new Promise((resolve) => setTimeout(resolve, 3500)),
      ]).catch(() => undefined);
      setAccountSaved(true);
      setTimeout(() => setAccountSaved(false), 2500);
    } finally {
      setSavingAccount(false);
    }
  };

  const onSaveOffer = async (values: OfferProfile) => {
    setSavingOffer(true);
    setOfferError(null);
    setOfferSaved(false);
    try {
      await saveOfferProfile({
        ...(offerProfile || {}),
        ...values,
      });
      setOfferSaved(true);
      setTimeout(() => setOfferSaved(false), 3000);
    } catch (err) {
      setOfferError(err instanceof Error ? err.message : 'Failed to save offer');
    } finally {
      setSavingOffer(false);
    }
  };

  const handleSaveSheetPref = () => {
    localStorage.setItem('leadit_sheet_url', sheetUrl.trim());
    setSheetSaved(true);
    setTimeout(() => setSheetSaved(false), 2000);
  };

  const handleSaveSender = async () => {
    setSavingSender(true);
    setSenderSaved(false);
    try {
      await saveSenderIdentity({
        senderName: outreachSenderName,
        senderEmail: outreachSenderEmail,
      });
      setSenderSaved(true);
      setTimeout(() => setSenderSaved(false), 2500);
    } finally {
      setSavingSender(false);
    }
  };

  const providerLabel = user?.providerData?.[0]?.providerId === 'google.com' ? 'Google' : 'Email / Password';
  const initials = (user?.displayName || user?.email || 'LI')
    .split(/\s+|@/)
    .filter(Boolean)
    .slice(0, 2)
    .map((s) => s[0]?.toUpperCase())
    .join('');

  return (
    <div className="flex min-h-screen flex-col overflow-x-hidden bg-slate-50">
      <Navbar
        userEmail={user?.email ?? null}
        displayName={user?.displayName ?? null}
        offerProfile={offerProfile}
        dailyCount={dailyCount}
        dailyLimit={dailyLimit}
        onLogout={logout}
      />

      <main className="mx-auto w-full max-w-5xl flex-1 space-y-6 px-4 py-8 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-600 hover:underline"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to Workspace
            </Link>
            <h1 className="mt-2 text-2xl font-bold tracking-tight text-slate-900">
              Your Profile &amp; Offer Settings
            </h1>
            <p className="text-sm text-slate-500">
              Manage your account identity, product offer, daily quota, and Google Sheets link.
            </p>
          </div>
        </div>

        {/* Summary Stats */}
        <div className="grid gap-3 sm:grid-cols-4">
          <StatCard label="Lookups Today" value={`${dailyCount} / ${dailyLimit}`} />
          <StatCard label="Saved Companies" value={String(savedCards.length)} />
          <StatCard label="Strong Fit Leads" value={String(stats.strong)} accent="emerald" />
          <StatCard label="Active Outreach" value={String(stats.contacted)} accent="indigo" />
        </div>

        <div className="grid gap-6 lg:grid-cols-5">
          {/* Account Info */}
          <section className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs lg:col-span-2">
            <div className="flex items-center gap-3">
              {user?.photoURL ? (
                <img
                  src={user.photoURL}
                  alt={user.displayName || 'User avatar'}
                  className="h-14 w-14 rounded-2xl border border-slate-200 object-cover"
                />
              ) : (
                <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-indigo-100 text-lg font-bold text-indigo-700">
                  {initials}
                </div>
              )}
              <div className="min-w-0">
                <h2 className="truncate text-base font-bold text-slate-900">
                  {user?.displayName || 'Leadit Member'}
                </h2>
                <p className="flex items-center gap-1 truncate text-xs text-slate-500">
                  <Mail className="h-3 w-3 shrink-0" />
                  {user?.email}
                </p>
                <span className="mt-1 inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-600">
                  <ShieldCheck className="h-3 w-3 text-emerald-600" />
                  Signed in via {providerLabel}
                </span>
              </div>
            </div>

            <div className="space-y-3 border-t border-slate-100 pt-4">
              <label className="block text-xs font-semibold text-slate-700">
                <span className="inline-flex items-center gap-1.5">
                  <UserIcon className="h-3.5 w-3.5 text-slate-400" />
                  Display Name
                </span>
              </label>
              <input
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="Your name"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
              />
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  disabled={savingAccount || !displayName.trim()}
                  onClick={handleSaveAccount}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white transition hover:bg-slate-800 disabled:opacity-50"
                >
                  {savingAccount && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  Update Name
                </button>
                {accountSaved && (
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-600">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Updated
                  </span>
                )}
              </div>
            </div>

            <div className="space-y-3 border-t border-slate-100 pt-4">
              <label className="block text-xs font-semibold text-slate-700">
                <span className="inline-flex items-center gap-1.5">
                  <Send className="h-3.5 w-3.5 text-indigo-600" />
                  Outreach Sender Identity
                </span>
              </label>
              <p className="text-[11px] text-slate-500">
                Used to sign your generated cold emails, LinkedIn DMs, and call scripts.
              </p>
              <input
                type="text"
                value={outreachSenderName}
                onChange={(e) => setOutreachSenderName(e.target.value)}
                placeholder={user?.displayName || 'Sender name'}
                aria-label="Outreach sender name"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-indigo-500 focus:outline-none"
              />
              <input
                type="email"
                value={outreachSenderEmail}
                onChange={(e) => setOutreachSenderEmail(e.target.value)}
                placeholder={user?.email || 'you@company.com'}
                aria-label="Outreach reply-to email"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-indigo-500 focus:outline-none"
              />
              <div className="flex items-center justify-between">
                <button
                  type="button"
                  disabled={savingSender}
                  onClick={handleSaveSender}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                >
                  {savingSender && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  Save Sender
                </button>
                {senderSaved && (
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-600">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Saved
                  </span>
                )}
              </div>
            </div>

            <div className="space-y-2 border-t border-slate-100 pt-4">
              <label className="block text-xs font-semibold text-slate-700">
                <span className="inline-flex items-center gap-1.5">
                  <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-600" />
                  Default Google Sheet URL
                </span>
              </label>
              <input
                type="text"
                value={sheetUrl}
                onChange={(e) => setSheetUrl(e.target.value)}
                placeholder="https://docs.google.com/spreadsheets/d/..."
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-emerald-500 focus:outline-none"
              />
              <div className="flex items-center justify-between">
                <button
                  type="button"
                  onClick={handleSaveSheetPref}
                  className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Save Sheet URL
                </button>
                {sheetSaved && (
                  <span className="text-xs font-medium text-emerald-600">Saved</span>
                )}
              </div>
            </div>
          </section>

          {/* Product Offer Profile Editor */}
          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs lg:col-span-3">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
                  <Target className="h-4 w-4 text-indigo-600" />
                  My Product Offer Profile
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  Leadit scores every discovered company and generates custom pitches based on this
                  offer.
                </p>
              </div>
              <button
                type="button"
                onClick={() => reset(SAMPLE_OFFER)}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
              >
                <Sparkles className="h-3.5 w-3.5 text-indigo-600" />
                Fill Sample
              </button>
            </div>

            <form onSubmit={handleSubmit(onSaveOffer)} className="mt-5 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Product / Agency Name
                </label>
                <input
                  {...register('productName')}
                  placeholder="e.g., PulseFlow AI"
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
                />
                {errors.productName && (
                  <p className="mt-1 text-xs text-rose-600">{errors.productName.message}</p>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">What We Sell</label>
                <textarea
                  {...register('whatWeSell')}
                  rows={3}
                  placeholder="1-3 sentences explaining your product or service..."
                  className="mt-1 w-full resize-y rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
                />
                {errors.whatWeSell && (
                  <p className="mt-1 text-xs text-rose-600">{errors.whatWeSell.message}</p>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Key Problems Solved
                </label>
                <textarea
                  {...register('problemsSolved')}
                  rows={3}
                  placeholder="e.g., Slow manual onboarding, low retention..."
                  className="mt-1 w-full resize-y rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
                />
                {errors.problemsSolved && (
                  <p className="mt-1 text-xs text-rose-600">{errors.problemsSolved.message}</p>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Ideal Customer Profile
                </label>
                <textarea
                  {...register('idealCustomer')}
                  rows={2}
                  placeholder="e.g., D2C brands, B2B SaaS startups (10-200 employees)"
                  className="mt-1 w-full resize-y rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
                />
                {errors.idealCustomer && (
                  <p className="mt-1 text-xs text-rose-600">{errors.idealCustomer.message}</p>
                )}
              </div>

              {offerSaved && (
                <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-800">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                  Offer Profile saved and active for your searches!
                </div>
              )}

              {syncWarning && (
                <div className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-800">
                  {syncWarning}
                </div>
              )}

              {offerError && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700">
                  {offerError}
                </div>
              )}

              <div className="flex justify-end pt-1">
                <button
                  type="submit"
                  disabled={savingOffer}
                  className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 disabled:opacity-60"
                >
                  {savingOffer && <Loader2 className="h-4 w-4 animate-spin" />}
                  {savingOffer ? 'Saving...' : 'Save Offer'}
                </button>
              </div>
            </form>
          </section>
        </div>
      </main>
    </div>
  );
}

function StatCard({
  label,
  value,
  accent = 'slate',
}: {
  label: string;
  value: string;
  accent?: 'slate' | 'emerald' | 'indigo';
}) {
  const color =
    accent === 'emerald'
      ? 'text-emerald-700'
      : accent === 'indigo'
        ? 'text-indigo-700'
        : 'text-slate-900';

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
      <p className="text-xs font-medium text-slate-500">{label}</p>
      <p className={`mt-1 text-2xl font-bold ${color}`}>{value}</p>
    </div>
  );
}
