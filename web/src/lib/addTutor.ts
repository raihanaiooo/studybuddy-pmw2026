/** Tambah tutor manual tanpa akun (tanpa React agar bisa diuji). */
import { validateTutorPrice } from './acceptApplicant';
import { normalizeWhatsapp } from './tutorApplication';
import { validateTutorProfile, type TutorProfileErrors } from './tutorProfile';

export interface NewTutorForm {
  name: string;
  price: string;
  whatsapp: string;
  email: string;
  university: string;
  gpa: string;
  payout: string;
  bio: string;
  subjects: string[];
  jenjang: string[];
  outsourced: boolean;
}

export type NewTutorErrors = TutorProfileErrors & { price?: string };

/** Isi RPC add_tutor. */
export interface NewTutor {
  full_name: string;
  price_per_hour: number;
  whatsapp: string;
  email: string | null;
  university: string | null;
  gpa: number | null;
  payout_account: string | null;
  bio: string | null;
  subjects: string[];
  jenjang_diajar: string[];
  is_outsourced: boolean;
}

export function validateNewTutor(form: NewTutorForm): { errors: NewTutorErrors; value?: NewTutor } {
  const profile = validateTutorProfile(form);
  const price = validateTutorPrice(form.price);
  const errors: NewTutorErrors = { ...profile.errors };
  if (price.error) errors.price = price.error;
  if (!form.whatsapp.trim()) errors.whatsapp = 'Nomor WhatsApp wajib diisi.';
  if (Object.keys(errors).length > 0) return { errors };
  const v = profile.value;
  return {
    errors,
    value: {
      full_name: v.name,
      price_per_hour: price.price as number,
      whatsapp: v.whatsapp as string,
      email: v.email,
      university: v.university,
      gpa: v.gpa,
      payout_account: v.payout,
      bio: v.bio,
      subjects: form.subjects,
      jenjang_diajar: form.jenjang,
      is_outsourced: form.outsourced,
    },
  };
}

const sameName = (name: string) => name.trim().replace(/\s+/g, ' ').toLowerCase();

/** Peringatan bila nama atau nomor WhatsApp sudah dipakai tutor lain; null bila tidak ada. */
export function duplicateWarning(tutors: ReadonlyArray<{ full_name: string; whatsapp: string | null }>, name: string, whatsapp: string): string | null {
  const byName = tutors.filter((t) => sameName(t.full_name) === sameName(name));
  const byWa = tutors.filter((t) => !!t.whatsapp && normalizeWhatsapp(t.whatsapp) === whatsapp);
  const lines: string[] = [];
  if (byName.length) lines.push(`Nama yang sama: ${byName.map((t) => t.full_name).join(', ')}.`);
  if (byWa.length) lines.push(`Nomor WhatsApp yang sama: ${byWa.map((t) => t.full_name).join(', ')}.`);
  return lines.length ? lines.join('\n') : null;
}

const MESSAGES: Array<[string, string]> = [
  ['bukan_admin', 'Hanya admin yang bisa menambah tutor.'],
  ['nama_tidak_valid', 'Nama wajib diisi, minimal 2 huruf.'],
  ['harga_tidak_valid', 'Harga harus lebih dari nol.'],
  ['whatsapp_tidak_valid', 'Nomor WhatsApp belum benar.'],
];

export function addTutorErrorMessage(error: { code?: string; message?: string }): string {
  const message = error.message ?? '';
  const hit = MESSAGES.find(([code]) => message.includes(code));
  if (hit) return hit[1];
  if (error.code === 'PGRST202') return 'Database belum diperbarui. Jalankan tambah-tutor-1-apply.sql di Supabase.';
  return `Tutor belum bisa disimpan: ${message}`;
}
