import { doc, onSnapshot, setDoc } from 'firebase/firestore';
import { useEffect, useState } from 'react';
import { db } from '../lib/firebase';
import { DailyLookups } from '../lib/types';

export const DAILY_LOOKUP_LIMIT = 25;

function getTodayString(): string {
  return new Date().toISOString().slice(0, 10);
}

function readLocalQuota(uid: string): DailyLookups {
  const today = getTodayString();
  try {
    const raw =
      localStorage.getItem(`leadit_quota_${uid}`) ||
      localStorage.getItem(`leadfit_quota_${uid}`);
    if (raw) {
      const parsed = JSON.parse(raw) as DailyLookups;
      if (parsed.date === today) return parsed;
    }
  } catch {
    // Ignore storage error
  }
  return { date: today, count: 0 };
}

function writeLocalQuota(uid: string, quota: DailyLookups): void {
  try {
    localStorage.setItem(`leadit_quota_${uid}`, JSON.stringify(quota));
  } catch {
    // Ignore storage error
  }
}

export function useDailyQuota(uid: string | undefined) {
  const [dailyLookups, setDailyLookups] = useState<DailyLookups>(() =>
    uid ? readLocalQuota(uid) : { date: getTodayString(), count: 0 }
  );

  useEffect(() => {
    if (!uid) return;
    setDailyLookups(readLocalQuota(uid));

    const userRef = doc(db, 'users', uid);
    const unsubscribe = onSnapshot(
      userRef,
      (snap) => {
        const data = snap.data();
        const today = getTodayString();
        if (data?.dailyLookups && data.dailyLookups.date === today) {
          const next = {
            date: today,
            count: Number(data.dailyLookups.count || 0),
          };
          setDailyLookups(next);
          writeLocalQuota(uid, next);
        }
      },
      () => {
        // Non-fatal if Firestore rules aren't deployed yet
      }
    );
    return unsubscribe;
  }, [uid]);

  const checkAndIncrementQuota = async () => {
    if (!uid) throw new Error('Not signed in');
    const today = getTodayString();
    const currentCount = dailyLookups.date === today ? dailyLookups.count : 0;
    if (currentCount >= DAILY_LOOKUP_LIMIT) {
      throw new Error(
        `Daily free-tier limit reached (${DAILY_LOOKUP_LIMIT} lookups/day). Try again tomorrow.`
      );
    }

    const nextQuota = { date: today, count: currentCount + 1 };
    setDailyLookups(nextQuota);
    writeLocalQuota(uid, nextQuota);

    try {
      const userRef = doc(db, 'users', uid);
      await Promise.race([
        setDoc(userRef, { dailyLookups: nextQuota }, { merge: true }),
        new Promise((resolve) => setTimeout(resolve, 2500)),
      ]);
    } catch {
      // Never block search if Firestore write fails
    }
  };

  return {
    dailyCount: dailyLookups.date === getTodayString() ? dailyLookups.count : 0,
    dailyLimit: DAILY_LOOKUP_LIMIT,
    checkAndIncrementQuota,
  };
}
