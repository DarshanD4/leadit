import {
  addDoc,
  collection,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
} from 'firebase/firestore';
import { useEffect, useState } from 'react';
import { db } from '../lib/firebase';
import { CampaignRecord } from '../lib/types';

function readLocalCampaigns(uid: string): CampaignRecord[] {
  try {
    const raw =
      localStorage.getItem(`leadit_campaigns_${uid}`) ||
      localStorage.getItem(`leadfit_campaigns_${uid}`);
    if (raw) {
      const parsed = JSON.parse(raw) as CampaignRecord[];
      return Array.isArray(parsed) ? parsed : [];
    }
  } catch {
    // Ignore storage error
  }
  return [];
}

function writeLocalCampaigns(uid: string, list: CampaignRecord[]): void {
  try {
    localStorage.setItem(`leadit_campaigns_${uid}`, JSON.stringify(list.slice(0, 8)));
  } catch {
    // Ignore storage error
  }
}

export function useCampaigns(uid: string | undefined) {
  const [campaigns, setCampaigns] = useState<CampaignRecord[]>(() =>
    uid ? readLocalCampaigns(uid) : []
  );

  useEffect(() => {
    if (!uid) {
      setCampaigns([]);
      return;
    }

    const local = readLocalCampaigns(uid);
    if (local.length > 0) setCampaigns(local);

    const ref = collection(db, 'users', uid, 'campaigns');
    const q = query(ref, orderBy('createdAt', 'desc'), limit(6));
    const unsubscribe = onSnapshot(
      q,
      (snap) => {
        const seen = new Set<string>();
        const list: CampaignRecord[] = [];
        for (const d of snap.docs) {
          const data = d.data() as CampaignRecord;
          const key = `${data.mode}:${data.query.toLowerCase()}:${(data.locationLabel || '').toLowerCase()}`;
          if (seen.has(key)) continue;
          seen.add(key);
          list.push({ ...data, id: d.id });
        }
        if (list.length > 0) {
          setCampaigns(list);
          writeLocalCampaigns(uid, list);
        }
      },
      () => {
        // Keep local history
      }
    );

    return unsubscribe;
  }, [uid]);

  const logCampaign = async (entry: Omit<CampaignRecord, 'id' | 'createdAt'>) => {
    if (!uid) return;
    const localRecord: CampaignRecord = {
      ...entry,
      id: `${Date.now()}`,
    };
    setCampaigns((prev) => {
      const filtered = prev.filter(
        (c) =>
          !(
            c.mode === entry.mode &&
            c.query.toLowerCase() === entry.query.toLowerCase() &&
            (c.locationLabel || '') === (entry.locationLabel || '')
          )
      );
      const next = [localRecord, ...filtered].slice(0, 6);
      writeLocalCampaigns(uid, next);
      return next;
    });

    try {
      const ref = collection(db, 'users', uid, 'campaigns');
      await Promise.race([
        addDoc(ref, {
          ...entry,
          createdAt: serverTimestamp(),
        }),
        new Promise((resolve) => setTimeout(resolve, 3000)),
      ]);
    } catch {
      // Non-fatal
    }
  };

  return { campaigns, logCampaign };
}
