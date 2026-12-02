import { User } from 'firebase/auth';
import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import { useCallback, useEffect, useState } from 'react';
import { db } from '../lib/firebase';

export interface SenderIdentity {
  senderName: string;
  senderEmail: string;
}

function getStorageKey(uid: string): string {
  return `leadit_sender_${uid}`;
}

export function getDefaultSenderIdentity(user: User | null): SenderIdentity {
  const email = user?.email || '';
  const name = user?.displayName || email.split('@')[0] || 'Leadit Member';
  return { senderName: name, senderEmail: email };
}

export function readStoredSenderIdentity(user: User | null): SenderIdentity {
  const fallback = getDefaultSenderIdentity(user);
  if (!user) return fallback;
  try {
    const raw =
      localStorage.getItem(getStorageKey(user.uid)) ||
      localStorage.getItem(`leadfit_sender_${user.uid}`);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<SenderIdentity>;
    return {
      senderName: parsed.senderName?.trim() || fallback.senderName,
      senderEmail: parsed.senderEmail?.trim() || fallback.senderEmail,
    };
  } catch {
    return fallback;
  }
}

/** Manages the logged-in user's outreach sender name and reply-to email. */
export function useSenderIdentity(user: User | null) {
  const [identity, setIdentity] = useState<SenderIdentity>(() =>
    readStoredSenderIdentity(user)
  );

  useEffect(() => {
    const base = readStoredSenderIdentity(user);
    setIdentity(base);
    if (!user) return;

    let active = true;
    getDoc(doc(db, 'users', user.uid))
      .then((snap) => {
        if (!active || !snap.exists()) return;
        const data = snap.data();
        const remote = data?.senderIdentity as Partial<SenderIdentity> | undefined;
        if (remote && (remote.senderName || remote.senderEmail)) {
          const next: SenderIdentity = {
            senderName: remote.senderName?.trim() || base.senderName,
            senderEmail: remote.senderEmail?.trim() || base.senderEmail,
          };
          setIdentity(next);
          localStorage.setItem(getStorageKey(user.uid), JSON.stringify(next));
        }
      })
      .catch(() => undefined);

    return () => {
      active = false;
    };
  }, [user?.uid, user?.displayName, user?.email]);

  const saveSenderIdentity = useCallback(
    async (next: SenderIdentity) => {
      const cleaned: SenderIdentity = {
        senderName: next.senderName.trim() || getDefaultSenderIdentity(user).senderName,
        senderEmail: next.senderEmail.trim() || getDefaultSenderIdentity(user).senderEmail,
      };
      setIdentity(cleaned);
      if (!user) return;
      localStorage.setItem(getStorageKey(user.uid), JSON.stringify(cleaned));
      await Promise.race([
        setDoc(
          doc(db, 'users', user.uid),
          {
            senderIdentity: cleaned,
            updatedAt: serverTimestamp(),
          },
          { merge: true }
        ),
        new Promise((resolve) => setTimeout(resolve, 3000)),
      ]).catch(() => undefined);
    },
    [user]
  );

  return {
    senderName: identity.senderName,
    senderEmail: identity.senderEmail,
    saveSenderIdentity,
  };
}
