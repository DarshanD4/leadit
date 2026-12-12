import { zodResolver } from '@hookform/resolvers/zod';
import { CheckCircle2, Globe, Loader2, Sparkles, Wand2, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { useAuth } from '../hooks/useAuth';
import { SAMPLE_OFFER } from '../hooks/useOfferProfile';
import { generateIcpFromBusiness } from '../lib/api';
import { OfferProfile } from '../lib/types';

const offerFormSchema = z.object({
  rawBusinessDescription: z.string().optional(),
  productName: z.string().trim().min(2, 'Enter your product or service name'),
  whatWeSell: z.string().trim().min(3, 'Describe what you sell'),
  problemsSolved: z.string().trim().min(3, 'List at least one problem you solve'),
  idealCustomer: z.string().trim().min(2, 'Describe your ideal customer'),
  companySizeRange: z.string().optional(),
  targetIndustriesText: z.string().optional(),
  targetGeographyText: z.string().optional(),
  targetBuyerRolesText: z.string().optional(),
  buyingSignalsText: z.string().optional(),
  exclusionsText: z.string().optional(),
});

type OfferFormValues = z.infer<typeof offerFormSchema>;

function toCsv(arr?: string[]): string {
  return (arr || []).join(', ');
}

function fromCsv(text?: string): string[] {
  return (text || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}

function profileToForm(offer: OfferProfile | null): OfferFormValues {
  return {
    rawBusinessDescription: offer?.rawBusinessDescription || '',
    productName: offer?.productName || '',
    whatWeSell: offer?.whatWeSell || '',
    problemsSolved: offer?.problemsSolved || '',
    idealCustomer: offer?.idealCustomer || '',
    companySizeRange: offer?.companySizeRange || '',
    targetIndustriesText: toCsv(offer?.targetIndustries),
    targetGeographyText: toCsv(offer?.targetGeography),
    targetBuyerRolesText: toCsv(offer?.targetBuyerRoles),
    buyingSignalsText: toCsv(offer?.buyingSignalsToWatch),
    exclusionsText: toCsv(offer?.exclusions),
  };
}

interface OfferModalProps {
  isOpen: boolean;
  initialOffer: OfferProfile | null;
  onClose: () => void;
  onSave: (data: OfferProfile) => Promise<void>;
}

export function OfferModal({ isOpen, initialOffer, onClose, onSave }: OfferModalProps) {
  const { user } = useAuth();
  const [saving, setSaving] = useState(false);
  const [generatingIcp, setGeneratingIcp] = useState(false);
  const [clientUrl, setClientUrl] = useState('');
  const [savedToast, setSavedToast] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const wasOpenRef = useRef(false);

  const {
    register,
    handleSubmit,
    reset,
    watch,
    formState: { errors },
  } = useForm<OfferFormValues>({
    resolver: zodResolver(offerFormSchema),
    defaultValues: profileToForm(initialOffer),
  });

  const rawDesc = watch('rawBusinessDescription');

  useEffect(() => {
    if (isOpen && !wasOpenRef.current) {
      reset(profileToForm(initialOffer));
      setClientUrl('');
      setError(null);
      setSavedToast(false);
    }
    wasOpenRef.current = isOpen;
  }, [isOpen, initialOffer, reset]);

  if (!isOpen) return null;

  const handleGenerateIcp = async () => {
    const desc = (rawDesc || '').trim();
    const url = clientUrl.trim();
    if (!user || (!url && desc.length < 10)) {
      setError(
        'Enter a client website URL (e.g., https://www.profim360.com/) or describe the business in at least 10 characters.'
      );
      return;
    }
    setGeneratingIcp(true);
    setError(null);
    try {
      const token = await user.getIdToken();
      const icp = await generateIcpFromBusiness(desc, token, url || undefined);
      reset(profileToForm(icp));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to generate ICP');
    } finally {
      setGeneratingIcp(false);
    }
  };

  const submitForm = async (values: OfferFormValues) => {
    setSaving(true);
    setError(null);
    try {
      await onSave({
        rawBusinessDescription: values.rawBusinessDescription || '',
        productName: values.productName,
        whatWeSell: values.whatWeSell,
        problemsSolved: values.problemsSolved,
        idealCustomer: values.idealCustomer,
        companySizeRange: values.companySizeRange || '',
        targetIndustries: fromCsv(values.targetIndustriesText),
        targetGeography: fromCsv(values.targetGeographyText),
        targetBuyerRoles: fromCsv(values.targetBuyerRolesText),
        buyingSignalsToWatch: fromCsv(values.buyingSignalsText),
        exclusions: fromCsv(values.exclusionsText),
        feedbackSummary: initialOffer?.feedbackSummary || [],
      });
      setSavedToast(true);
      setTimeout(() => {
        setSavedToast(false);
        onClose();
      }, 450);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save ICP & offer');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-900/50 p-4 backdrop-blur-xs">
      <div className="my-8 max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">My ICP &amp; Product Offer</h2>
            <p className="mt-1 text-xs text-slate-500">
              Describe your business in plain English to auto-build a role-aware ICP, or edit the
              fields below.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close ICP modal"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Natural-Language Business-to-ICP Builder */}
        <div className="mt-4 space-y-2.5 rounded-xl border border-indigo-200 bg-indigo-50/70 p-4">
          <label className="block text-xs font-semibold text-indigo-950">
            Client Website URL or Plain-English ICP Builder
          </label>
          <div className="relative">
            <Globe className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="url"
              value={clientUrl}
              onChange={(e) => setClientUrl(e.target.value)}
              placeholder="Client website URL (e.g., https://www.profim360.com/)"
              aria-label="Client website URL"
              className="w-full rounded-xl border border-indigo-200 bg-white py-2 pr-3 pl-8 text-xs text-slate-900 focus:border-indigo-500 focus:outline-none"
            />
          </div>
          <textarea
            {...register('rawBusinessDescription')}
            rows={2}
            placeholder='Optional notes or pitch (e.g., "Target facility managers & manufacturing plants in Coimbatore alone.")'
            className="w-full rounded-xl border border-indigo-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-indigo-500 focus:outline-none"
          />
          <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] text-indigo-700">
              AI maps your offer to target industries, buyer roles, buying signals, and exclusions.
            </span>
            <button
              type="button"
              disabled={generatingIcp}
              onClick={handleGenerateIcp}
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-indigo-700 disabled:opacity-60"
            >
              {generatingIcp ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Wand2 className="h-3.5 w-3.5" />
              )}
              {generatingIcp ? 'Building ICP...' : 'Generate ICP with AI'}
            </button>
          </div>
        </div>

        <form onSubmit={handleSubmit(submitForm)} className="mt-4 space-y-3.5">
          <div className="grid gap-3.5 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-700">
                Product / Agency Name
              </label>
              <input
                {...register('productName')}
                placeholder="e.g., PulseFlow AI"
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
              />
              {errors.productName && (
                <p className="mt-1 text-xs text-rose-600">{errors.productName.message}</p>
              )}
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700">
                Target Company Size / Stage
              </label>
              <input
                {...register('companySizeRange')}
                placeholder="e.g., 10-200 employees or Series A+"
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700">What We Sell</label>
            <textarea
              {...register('whatWeSell')}
              rows={2}
              placeholder="1-3 sentences explaining your product or service..."
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
            />
            {errors.whatWeSell && (
              <p className="mt-1 text-xs text-rose-600">{errors.whatWeSell.message}</p>
            )}
          </div>

          <div className="grid gap-3.5 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-700">
                Key Problems Solved
              </label>
              <textarea
                {...register('problemsSolved')}
                rows={2}
                placeholder="Slow manual onboarding, low retention..."
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-indigo-500 focus:outline-none"
              />
              {errors.problemsSolved && (
                <p className="mt-1 text-xs text-rose-600">{errors.problemsSolved.message}</p>
              )}
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700">
                Ideal Customer Summary
              </label>
              <textarea
                {...register('idealCustomer')}
                rows={2}
                placeholder="D2C brands, B2B SaaS startups..."
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-indigo-500 focus:outline-none"
              />
              {errors.idealCustomer && (
                <p className="mt-1 text-xs text-rose-600">{errors.idealCustomer.message}</p>
              )}
            </div>
          </div>

          <div className="grid gap-3.5 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-700">
                Priority Buyer Roles (comma-separated)
              </label>
              <input
                {...register('targetBuyerRolesText')}
                placeholder="Head of Marketing, CTO, Operations Head, Founder"
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700">
                Target Industries (comma-separated)
              </label>
              <input
                {...register('targetIndustriesText')}
                placeholder="D2C E-Commerce, B2B SaaS, Real Estate"
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700">
                Buying Signals to Watch
              </label>
              <input
                {...register('buyingSignalsText')}
                placeholder="Hiring growth roles, new launch, expansion"
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700">
                Exclusions (Bad Fits)
              </label>
              <input
                {...register('exclusionsText')}
                placeholder="Government, academic journals, solo hobbyists"
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-indigo-500 focus:outline-none"
              />
            </div>
          </div>

          {savedToast && (
            <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-800">
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
              ICP &amp; Offer saved!
            </div>
          )}

          {error && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700">
              {error}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <button
              type="button"
              onClick={() => reset(profileToForm(SAMPLE_OFFER))}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 transition hover:bg-slate-100"
            >
              <Sparkles className="h-3.5 w-3.5 text-indigo-600" />
              Load Sample Business
            </button>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="rounded-xl bg-indigo-600 px-5 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 disabled:opacity-60"
              >
                {saving ? 'Saving...' : 'Save ICP & Offer'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
