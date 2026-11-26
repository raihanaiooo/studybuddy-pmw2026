import { useCallback, useEffect, useState } from 'react';
import type { Tutor, TutorDocument, TutorPrivate, VerificationStatus } from '../types/tutor';
import {
  fetchTutorById,
  fetchTutorDocuments,
  fetchTutorPrivate,
  updateVerificationStatus,
} from '../lib/api/tutor';

export function useTutorDetail(tutorId: string | undefined) {
  const [tutor, setTutor] = useState<Tutor | null>(null);
  const [documents, setDocuments] = useState<TutorDocument[]>([]);
  const [priv, setPriv] = useState<TutorPrivate>({ whatsapp: null, email: null, payout_account: null, meet_links: [] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [updating, setUpdating] = useState(false);

  const load = useCallback(async () => {
    if (!tutorId) return;
    setLoading(true);
    setError(null);
    try {
      const [t, docs, p] = await Promise.all([
        fetchTutorById(tutorId),
        fetchTutorDocuments(tutorId),
        fetchTutorPrivate(tutorId),
      ]);
      if (!t) {
        setError('Tutor tidak ditemukan');
        return;
      }
      setTutor(t);
      setDocuments(docs);
      setPriv(p);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Gagal memuat data');
    } finally {
      setLoading(false);
    }
  }, [tutorId]);

  useEffect(() => {
    load();
  }, [load]);

  const verify = useCallback(
    async (status: VerificationStatus, note: string) => {
      if (!tutor) return;
      setUpdating(true);
      try {
        await updateVerificationStatus(tutor.id, status, note);
        setTutor({
          ...tutor,
          verification_status: status,
          verification_note: note || null,
        });
      } finally {
        setUpdating(false);
      }
    },
    [tutor]
  );

  return {
    tutor,
    documents,
    priv,
    loading,
    error,
    updating,
    verify,
    reload: load,
  };
}