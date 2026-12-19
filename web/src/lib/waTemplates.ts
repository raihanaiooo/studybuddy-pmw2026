/** Template pesan WhatsApp yang bisa diubah di Pengaturan (tanpa React agar bisa diuji). */
import { normalizeWhatsapp } from './tutorApplication';

export type TemplateKey = 'tagihan' | 'info_kelas';
export type WaTemplates = Record<TemplateKey, string>;

export const TEMPLATE_INFO: Record<TemplateKey, { label: string; hint: string; placeholders: string[] }> = {
  tagihan: {
    label: 'Pesan tagihan',
    hint: 'Dipakai tombol Ingatkan di menu Pembayaran.',
    placeholders: ['buddy', 'fo', 'layanan', 'sisa', 'rekening'],
  },
  info_kelas: {
    label: 'Info kelas',
    hint: 'Dipakai tombol Info kelas di menu Jadwal.',
    placeholders: ['buddy', 'fo', 'layanan', 'mapel', 'jadwal', 'tutor', 'link'],
  },
};

export const DEFAULT_TEMPLATES: WaTemplates = {
  tagihan:
    'Halo Kak {buddy}, ini pengingat dari Study Buddy untuk order {fo} ({layanan}). Sisa pembayaran: {sisa}. Kalau sudah dibayar, mohon kirim buktinya ya. Terima kasih 🙏',
  info_kelas: 'Halo Kak {buddy}, ini info kelas Study Buddy.\nJadwal: {jadwal}\nTutor: {tutor}\nLink GMeet: {link}',
};

const MAX_LENGTH = 1000;

export function fillTemplate(template: string, values: Record<string, string>): string {
  return template.replace(/\{(\w+)\}/g, (found, key) => values[key] ?? found);
}

/** Gabungkan isi tersimpan dengan bawaan; yang kosong atau rusak memakai bawaan. */
export function mergeTemplates(stored: unknown): WaTemplates {
  const source = (stored ?? {}) as Record<string, unknown>;
  const pick = (key: TemplateKey) => {
    const value = source[key];
    return typeof value === 'string' && value.trim() ? value : DEFAULT_TEMPLATES[key];
  };
  return { tagihan: pick('tagihan'), info_kelas: pick('info_kelas') };
}

export function validateTemplate(key: TemplateKey, text: string): string | null {
  if (!text.trim()) return 'Pesan tidak boleh kosong.';
  if (text.length > MAX_LENGTH) return `Pesan terlalu panjang (maksimal ${MAX_LENGTH} huruf).`;
  const unknown = (text.match(/\{\w+\}/g) ?? []).filter((p) => !TEMPLATE_INFO[key].placeholders.includes(p.slice(1, -1)));
  return unknown.length ? `Penanda tidak dikenal: ${[...new Set(unknown)].join(', ')}.` : null;
}

/** Tautan wa.me ke nomor yang benar; null bila nomor kosong atau salah. */
export function waLink(whatsapp: string | null | undefined, text: string): string | null {
  const wa = normalizeWhatsapp((whatsapp ?? '').trim());
  return /^62[0-9]{8,13}$/.test(wa) ? `https://wa.me/${wa}?text=${encodeURIComponent(text)}` : null;
}

export interface ClassInfoSession {
  session_date: string | null;
  start_time: string | null;
  tz: string | null;
  date_note: string | null;
  tutor_name: string | null;
  meet_link: string | null;
  order: { form_no: string; buddy_name: string; service_name: string; subject: string | null; whatsapp: string | null };
}

function scheduleText(s: ClassInfoSession): string {
  if (!s.session_date) return s.date_note || '-';
  const date = new Date(`${s.session_date}T00:00:00`).toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  return s.start_time ? `${date} pukul ${s.start_time.slice(0, 5)} ${s.tz ?? ''}`.trim() : date;
}

export function classInfoLink(s: ClassInfoSession, template: string): { url?: string; problem?: string } {
  const text = fillTemplate(template, {
    buddy: s.order.buddy_name,
    fo: s.order.form_no,
    layanan: s.order.service_name,
    mapel: s.order.subject || s.order.service_name,
    jadwal: scheduleText(s),
    tutor: s.tutor_name || '-',
    link: s.meet_link || '',
  });
  const url = waLink(s.order.whatsapp, text);
  if (!url) return { problem: 'Tanpa nomor WA' };
  if (!s.meet_link && template.includes('{link}')) return { problem: 'Isi link GMeet dulu' };
  return { url };
}
