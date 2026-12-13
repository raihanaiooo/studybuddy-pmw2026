import { supabase } from '../supabase';
import type { NewTutor } from '../addTutor';

/** Nama dan WhatsApp semua tutor, untuk mencegah data dobel. */
export async function fetchTutorContacts(): Promise<Array<{ full_name: string; whatsapp: string | null }>> {
  const [tutors, priv] = await Promise.all([
    supabase.from('tutors').select('id, full_name'),
    supabase.from('tutor_private').select('tutor_id, whatsapp'),
  ]);
  if (tutors.error) throw tutors.error;
  if (priv.error) throw priv.error;
  const wa = new Map((priv.data ?? []).map((p) => [p.tutor_id, p.whatsapp as string | null]));
  return (tutors.data ?? []).map((t) => ({ full_name: t.full_name as string, whatsapp: wa.get(t.id) ?? null }));
}

export async function addTutor(tutor: NewTutor): Promise<void> {
  const { error } = await supabase.rpc('add_tutor', { p: tutor });
  if (error) throw error;
}
