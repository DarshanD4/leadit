import { doc, onSnapshot, serverTimestamp, setDoc } from 'firebase/firestore';
import { useEffect, useState } from 'react';
import { db } from '../lib/firebase';
import { OfferProfile } from '../lib/types';

export const SAMPLE_OFFER: OfferProfile = {
  rawBusinessDescription:
    'I sell PulseFlow AI, an automated customer onboarding and WhatsApp/email lifecycle retention platform for fast-growing D2C brands and B2B SaaS teams (10-200 employees).',
  productName: 'PulseFlow AI',
  whatWeSell:
    'Automated customer onboarding and retention workflows with WhatsApp/email lifecycle triggers and AI support triage for growing digital brands.',
  problemsSolved:
    'High drop-off during customer onboarding, slow manual support responses, and fragmented CRM/order follow-up.',
  idealCustomer:
    'Fast-growing D2C brands, B2B SaaS teams (10–200 employees), and digital-first consumer startups.',
  targetIndustries: ['D2C E-Commerce', 'B2B SaaS', 'Consumer Brands', 'Digital Tech Startups'],
  targetGeography: ['India', 'Global'],
  companySizeRange: '10–200 employees',
  targetBuyerRoles: ['Head of Marketing', 'Head of Operations', 'Founder & CEO', 'Product Head'],
  buyingSignalsToWatch: [
    'Hiring support or growth roles',
    'Scaling direct-to-consumer store',
    'Launching new product lines',
  ],
  exclusions: ['Government agencies', 'Academic journals', 'Single-person hobby blogs'],
  feedbackSummary: [],
};

function getLocalOfferKey(uid: string): string {
  return `leadit_offer_${uid}`;
}

function readLocalOffer(uid: string): OfferProfile | null {
  try {
    const raw =
      localStorage.getItem(getLocalOfferKey(uid)) ||
      localStorage.getItem(`leadfit_offer_${uid}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as OfferProfile;
    if (parsed && parsed.productName) return parsed;
  } catch {
    // Ignore storage errors
  }
  return null;
}

function writeLocalOffer(uid: string, offer: OfferProfile): void {
  try {
    localStorage.setItem(getLocalOfferKey(uid), JSON.stringify(offer));
  } catch {
    // Ignore storage errors
  }
}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  return Promise.race([
    promise.finally(() => {
      if (timer) clearTimeout(timer);
    }),
    new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new Error('Firestore sync timed out')), ms);
    }),
  ]);
}

export function useOfferProfile(uid: string | undefined) {
  const [offerProfile, setOfferProfile] = useState<OfferProfile | null>(() =>
    uid ? readLocalOffer(uid) : null
  );
  const [loading, setLoading] = useState(true);
  const [syncWarning, setSyncWarning] = useState<string | null>(null);

  useEffect(() => {
    if (!uid) {
      setOfferProfile(null);
      setLoading(false);
      setSyncWarning(null);
      return;
    }

    const local = readLocalOffer(uid);
    if (local) {
      setOfferProfile(local);
    }

    const offerRef = doc(db, 'users', uid, 'profile', 'offer');
    const unsubscribe = onSnapshot(
      offerRef,
      (snap) => {
        if (snap.exists()) {
          const data = snap.data() as OfferProfile;
          const clean: OfferProfile = {
            rawBusinessDescription: data.rawBusinessDescription || '',
            productName: data.productName || '',
            whatWeSell: data.whatWeSell || '',
            problemsSolved: data.problemsSolved || '',
            idealCustomer: data.idealCustomer || '',
            targetIndustries: data.targetIndustries || [],
            targetGeography: data.targetGeography || [],
            companySizeRange: data.companySizeRange || '',
            targetBuyerRoles: data.targetBuyerRoles || [],
            buyingSignalsToWatch: data.buyingSignalsToWatch || [],
            exclusions: data.exclusions || [],
            feedbackSummary: data.feedbackSummary || [],
          };
          setOfferProfile(clean);
          writeLocalOffer(uid, clean);
          setSyncWarning(null);
        } else if (!readLocalOffer(uid)) {
          setOfferProfile(null);
        }
        setLoading(false);
      },
      () => {
        setLoading(false);
      }
    );

    return unsubscribe;
  }, [uid]);

  const saveOfferProfile = async (data: OfferProfile) => {
    if (!uid) throw new Error('Not signed in');
    const cleanOffer: OfferProfile = {
      rawBusinessDescription: data.rawBusinessDescription?.trim() || '',
      productName: data.productName.trim(),
      whatWeSell: data.whatWeSell.trim(),
      problemsSolved: data.problemsSolved.trim(),
      idealCustomer: data.idealCustomer.trim(),
      targetIndustries: data.targetIndustries || [],
      targetGeography: data.targetGeography || [],
      companySizeRange: data.companySizeRange?.trim() || '',
      targetBuyerRoles: data.targetBuyerRoles || [],
      buyingSignalsToWatch: data.buyingSignalsToWatch || [],
      exclusions: data.exclusions || [],
      feedbackSummary: data.feedbackSummary ?? offerProfile?.feedbackSummary ?? [],
    };

    setOfferProfile(cleanOffer);
    writeLocalOffer(uid, cleanOffer);

    try {
      const offerRef = doc(db, 'users', uid, 'profile', 'offer');
      await withTimeout(
        setDoc(
          offerRef,
          {
            ...cleanOffer,
            updatedAt: serverTimestamp(),
          },
          { merge: true }
        ),
        4500
      );
      setSyncWarning(null);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Cloud sync unavailable';
      setSyncWarning(
        `Saved locally. Cloud Firestore sync failed (${msg}).`
      );
    }
  };

  const appendFeedbackPreference = async (insight: string) => {
    if (!uid || !offerProfile) return;
    const existing = offerProfile.feedbackSummary || [];
    const nextFeedback = Array.from(new Set([...existing, insight])).slice(-12);
    await saveOfferProfile({
      ...offerProfile,
      feedbackSummary: nextFeedback,
    });
  };

  const fillSampleOffer = async () => {
    await saveOfferProfile(SAMPLE_OFFER);
  };

  return {
    offerProfile,
    loading,
    syncWarning,
    saveOfferProfile,
    appendFeedbackPreference,
    fillSampleOffer,
  };
}
