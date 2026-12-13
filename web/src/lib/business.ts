/** Info bisnis yang bisa diubah di Pengaturan (tanpa React agar bisa diuji). */
import { ADMIN_WA_NUMBER } from './whatsapp';
import { normalizeWhatsapp } from './tutorApplication';

export interface Business {
  admin_wa: string;
  email: string;
  hours: string;
  rekening: string;
  slip_signer: string;
  slip_note: string;
}

export const DEFAULT_BUSINESS: Business = {
  admin_wa: ADMIN_WA_NUMBER,
  email: 'friendlystudybuddy@gmail.com',
  hours: 'Senin–Sabtu, 08.00–20.00',
  rekening: '',
  slip_signer: 'Dhimas Rhobi',
  slip_note: 'Mohon periksa kembali kesesuaian data sesi di atas.\nBukti transfer dilampirkan bersama dokumen ini.',
};

const KEYS = Object.keys(DEFAULT_BUSINESS) as Array<keyof Business>;
const validWa = (wa: string) => /^62[0-9]{8,13}$/.test(wa);

/** Gabungkan isi tersimpan dengan bawaan; yang kosong atau rusak memakai bawaan. */
export function mergeBusiness(stored: unknown): Business {
  const source = (stored ?? {}) as Record<string, unknown>;
  const result = { ...DEFAULT_BUSINESS };
  for (const key of KEYS) {
    const value = source[key];
    if (typeof value === 'string' && value.trim()) result[key] = value;
  }
  if (!validWa(result.admin_wa)) result.admin_wa = DEFAULT_BUSINESS.admin_wa;
  return result;
}

export function validateBusiness(input: Business): { value?: Business; errors?: Partial<Record<keyof Business, string>> } {
  const value = Object.fromEntries(KEYS.map((k) => [k, input[k].trim()])) as unknown as Business;
  value.admin_wa = normalizeWhatsapp(value.admin_wa);
  const errors: Partial<Record<keyof Business, string>> = {};
  if (!validWa(value.admin_wa)) errors.admin_wa = 'Nomor WA tidak valid, contoh 081234567890.';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.email)) errors.email = 'Email tidak valid.';
  if (!value.hours) errors.hours = 'Isi jam layanan.';
  if (!value.slip_signer) errors.slip_signer = 'Isi nama penanda tangan.';
  if (value.slip_note.length > 500) errors.slip_note = 'Catatan terlalu panjang (maksimal 500 huruf).';
  return Object.keys(errors).length ? { errors } : { value };
}

/** 628999303251 menjadi 0899-9303-251. */
export function displayWa(wa: string): string {
  const local = wa.replace(/^62/, '0');
  return [local.slice(0, 4), local.slice(4, 8), local.slice(8)].filter(Boolean).join('-');
}
