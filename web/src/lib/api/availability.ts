import { supabase } from '../supabase';
import { todayWib } from '../orderView';
import type { Availability, Tz } from '../availability';

const hhmm = (time: string | null) => (time ? time.slice(0, 5) : undefined);

export async function fetchAvailability(tutorId: string): Promise<{ availability: Availability; confirmedAt: string | null }> {
  const [head, weekly, dates, tutor] = await Promise.all([
    supabase.from('tutor_availability').select('tz, confirmed_at').eq('tutor_id', tutorId).maybeSingle(),
    supabase.from('tutor_weekly_slots').select('weekday, start_time, end_time').eq('tutor_id', tutorId).order('weekday').order('start_time'),
    supabase.from('tutor_date_slots').select('slot_date, kind, start_time, end_time').eq('tutor_id', tutorId).gte('slot_date', todayWib()).order('slot_date').order('start_time'),
    supabase.from('tutors').select('subjects').eq('id', tutorId).single(),
  ]);
  const error = head.error ?? weekly.error ?? dates.error ?? tutor.error;
  if (error) throw error;
  return {
    confirmedAt: head.data?.confirmed_at ?? null,
    availability: {
      tz: (head.data?.tz ?? 'WIB') as Tz,
      subjects: tutor.data?.subjects ?? [],
      weekly: (weekly.data ?? []).map((s) => ({ weekday: s.weekday, start: hhmm(s.start_time)!, end: hhmm(s.end_time)! })),
      dates: (dates.data ?? []).map((s) => ({ date: s.slot_date, kind: s.kind, start: hhmm(s.start_time), end: hhmm(s.end_time) })),
    },
  };
}

export async function saveAvailability(availability: Availability): Promise<string> {
  const { data, error } = await supabase.rpc('save_my_availability', { p: availability });
  if (error) throw error;
  return data as string;
}

export async function fetchMyTutor(): Promise<{ id: string; full_name: string; subjects: string[] } | null> {
  const { data: id, error } = await supabase.rpc('current_tutor_id');
  if (error) throw error;
  if (!id) return null;
  const tutor = await supabase.from('tutors').select('id, full_name, subjects').eq('id', id).single();
  if (tutor.error) throw tutor.error;
  return tutor.data;
}

/** Tautan atur password lewat edge function; galat fungsi diteruskan apa adanya. */
export async function inviteTutor(tutorId: string): Promise<string> {
  const { data, error } = await supabase.functions.invoke('invite-tutor', { body: { tutor_id: tutorId } });
  if (error) {
    const body = await (error as { context?: Response }).context?.json?.().catch(() => null);
    throw new Error(body?.error ?? 'Fungsi undangan belum bisa dihubungi. Pastikan invite-tutor sudah di-deploy.');
  }
  return data.token_hash as string;
}
