import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { useEffect, useState } from 'react';
import { db } from '../lib/firebase';
import { CompanyCardData, OutreachDrafts, PipelineStatus } from '../lib/types';

function readLocalCards(uid: string): CompanyCardData[] {
  try {
    const raw =
      localStorage.getItem(`leadit_cards_${uid}`) ||
      localStorage.getItem(`leadfit_cards_${uid}`);
    if (raw) {
      const parsed = JSON.parse(raw) as CompanyCardData[];
      return Array.isArray(parsed) ? parsed : [];
    }
  } catch {
    // Ignore storage errors
  }
  return [];
}

function writeLocalCards(uid: string, cards: CompanyCardData[]): void {
  try {
    localStorage.setItem(`leadit_cards_${uid}`, JSON.stringify(cards));
  } catch {
    // Ignore storage errors
  }
}

export function normalizePipelineStatus(status: PipelineStatus | undefined): PipelineStatus {
  if (!status || status === 'new') return 'Discovered';
  if (status === 'contacted') return 'Contacted';
  if (status === 'replied') return 'Replied';
  if (status === 'won') return 'Customer';
  if (status === 'lost') return 'Lost';
  return status;
}

export function useSavedCards(uid: string | undefined) {
  const [savedCards, setSavedCards] = useState<CompanyCardData[]>(() =>
    uid ? readLocalCards(uid) : []
  );
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!uid) {
      setSavedCards([]);
      setLoading(false);
      return;
    }

    const local = readLocalCards(uid);
    if (local.length > 0) {
      setSavedCards(local);
    }

    const cardsRef = collection(db, 'users', uid, 'cards');
    const q = query(cardsRef, orderBy('updatedAt', 'desc'));

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const list = snapshot.docs.map((d) => {
          const data = d.data() as CompanyCardData;
          return {
            ...data,
            id: d.id,
            pipelineStatus: normalizePipelineStatus(data.pipelineStatus),
          };
        });
        if (list.length > 0) {
          setSavedCards(list);
          writeLocalCards(uid, list);
        }
        setLoading(false);
      },
      () => {
        setLoading(false);
      }
    );

    return unsubscribe;
  }, [uid]);

  const upsertLocal = (incoming: CompanyCardData[]) => {
    if (!uid) return;
    setSavedCards((prev) => {
      const map = new Map(prev.map((c) => [c.webId, c]));
      for (const card of incoming) {
        const existing = map.get(card.webId);
        map.set(card.webId, {
          ...card,
          id: card.webId,
          pipelineStatus: normalizePipelineStatus(
            existing?.pipelineStatus || card.pipelineStatus || 'Discovered'
          ),
          feedbackLabels: existing?.feedbackLabels ?? card.feedbackLabels ?? [],
          nextAction: existing?.nextAction ?? card.nextAction ?? '',
          notes: existing?.notes ?? card.notes ?? '',
          outreachDrafts: card.outreachDrafts ?? existing?.outreachDrafts ?? null,
        });
      }
      const next = Array.from(map.values());
      writeLocalCards(uid, next);
      return next;
    });
  };

  const saveCard = async (card: CompanyCardData) => {
    if (!uid) throw new Error('Not signed in');
    upsertLocal([card]);

    try {
      const existing = savedCards.find((c) => c.webId === card.webId);
      const cardRef = doc(db, 'users', uid, 'cards', card.webId);
      await Promise.race([
        setDoc(
          cardRef,
          {
            ...card,
            id: card.webId,
            pipelineStatus: normalizePipelineStatus(
              existing?.pipelineStatus || card.pipelineStatus || 'Discovered'
            ),
            feedbackLabels: existing?.feedbackLabels ?? card.feedbackLabels ?? [],
            nextAction: existing?.nextAction ?? card.nextAction ?? '',
            notes: existing?.notes ?? card.notes ?? '',
            outreachDrafts: card.outreachDrafts ?? existing?.outreachDrafts ?? null,
            createdAt: existing?.createdAt || serverTimestamp(),
            updatedAt: serverTimestamp(),
          },
          { merge: true }
        ),
        new Promise((resolve) => setTimeout(resolve, 4000)),
      ]);
    } catch {
      // Local copy already persisted
    }
  };

  const saveCardsBatch = async (cards: CompanyCardData[]) => {
    if (!uid || cards.length === 0) return;
    upsertLocal(cards);

    try {
      const batch = writeBatch(db);
      for (const card of cards) {
        const existing = savedCards.find((c) => c.webId === card.webId);
        const cardRef = doc(db, 'users', uid, 'cards', card.webId);
        batch.set(
          cardRef,
          {
            ...card,
            id: card.webId,
            pipelineStatus: normalizePipelineStatus(
              existing?.pipelineStatus || card.pipelineStatus || 'Discovered'
            ),
            feedbackLabels: existing?.feedbackLabels ?? card.feedbackLabels ?? [],
            nextAction: existing?.nextAction ?? card.nextAction ?? '',
            notes: existing?.notes ?? card.notes ?? '',
            outreachDrafts: card.outreachDrafts ?? existing?.outreachDrafts ?? null,
            createdAt: existing?.createdAt || serverTimestamp(),
            updatedAt: serverTimestamp(),
          },
          { merge: true }
        );
      }
      await Promise.race([
        batch.commit(),
        new Promise((resolve) => setTimeout(resolve, 4000)),
      ]);
    } catch {
      // Local copy already persisted
    }
  };

  const updateCardStatus = async (webId: string, pipelineStatus: PipelineStatus) => {
    if (!uid) return;
    const norm = normalizePipelineStatus(pipelineStatus);
    setSavedCards((prev) => {
      const next = prev.map((c) => (c.webId === webId ? { ...c, pipelineStatus: norm } : c));
      writeLocalCards(uid, next);
      return next;
    });
    try {
      const cardRef = doc(db, 'users', uid, 'cards', webId);
      await updateDoc(cardRef, {
        pipelineStatus: norm,
        updatedAt: serverTimestamp(),
      });
    } catch {
      // Local state updated
    }
  };

  const updateCardNotes = async (webId: string, notes: string, nextAction?: string) => {
    if (!uid) return;
    setSavedCards((prev) => {
      const next = prev.map((c) =>
        c.webId === webId
          ? { ...c, notes, nextAction: nextAction ?? c.nextAction ?? '' }
          : c
      );
      writeLocalCards(uid, next);
      return next;
    });
    try {
      const cardRef = doc(db, 'users', uid, 'cards', webId);
      await updateDoc(cardRef, {
        notes,
        ...(nextAction !== undefined ? { nextAction } : {}),
        updatedAt: serverTimestamp(),
      });
    } catch {
      // Local state updated
    }
  };

  const updateCardOutreach = async (webId: string, outreachDrafts: OutreachDrafts) => {
    if (!uid) return;
    setSavedCards((prev) => {
      const next = prev.map((c) => (c.webId === webId ? { ...c, outreachDrafts } : c));
      writeLocalCards(uid, next);
      return next;
    });
    try {
      const cardRef = doc(db, 'users', uid, 'cards', webId);
      await updateDoc(cardRef, {
        outreachDrafts,
        updatedAt: serverTimestamp(),
      });
    } catch {
      // Local state updated
    }
  };

  const toggleCardFeedback = async (webId: string, label: string) => {
    if (!uid) return;
    let nextLabels: string[] = [];
    setSavedCards((prev) => {
      const next = prev.map((c) => {
        if (c.webId !== webId) return c;
        const curr = c.feedbackLabels || [];
        nextLabels = curr.includes(label)
          ? curr.filter((x) => x !== label)
          : [...curr, label];
        return { ...c, feedbackLabels: nextLabels };
      });
      writeLocalCards(uid, next);
      return next;
    });

    try {
      const cardRef = doc(db, 'users', uid, 'cards', webId);
      await updateDoc(cardRef, {
        feedbackLabels: nextLabels,
        updatedAt: serverTimestamp(),
      });
    } catch {
      // Local state updated
    }
  };

  const deleteCard = async (webId: string) => {
    if (!uid) return;
    setSavedCards((prev) => {
      const next = prev.filter((c) => c.webId !== webId);
      writeLocalCards(uid, next);
      return next;
    });
    try {
      const cardRef = doc(db, 'users', uid, 'cards', webId);
      await deleteDoc(cardRef);
    } catch {
      // Local state updated
    }
  };

  return {
    savedCards,
    loading,
    saveCard,
    saveCardsBatch,
    updateCardStatus,
    updateCardNotes,
    updateCardOutreach,
    toggleCardFeedback,
    deleteCard,
  };
}
