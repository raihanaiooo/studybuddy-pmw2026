/** Logika form order, sesi, dan pembayaran (tanpa React agar bisa diuji). */
import { normalizeWhatsapp } from './tutorApplication';

export type Errors<T> = Partial<Record<keyof T, string>>;
export type SessionStatus = 'terjadwal' | 'selesai' | 'batal';

export interface OrderForm {
  form_no: string;
  lead_id: string | null;
  package_id: string | null;
  buddy_name: string;
  age: string;
  grade: string;
  school: string;
  whatsapp: string;
  service_category: string;
  service_name: string;
  subject: string;
  kind: 'paket' | 'lepas';
  sessions_total: string;
  total_price: string;
  reschedule_quota: string;
  ordered_at: string;
  valid_until: string;
  notes: string;
}

export function emptyOrderForm(today: string): OrderForm {
  return {
    form_no: '', lead_id: null, package_id: null, buddy_name: '', age: '', grade: '', school: '', whatsapp: '',
    service_category: '', service_name: '', subject: '', kind: 'paket', sessions_total: '1', total_price: '',
    reschedule_quota: '', ordered_at: today, valid_until: '', notes: '',
  };
}

export interface Lead {
  id: string;
  name: string | null;
  whatsapp: string | null;
  subject: string | null;
  jenjang: string | null;
  notes: string | null;
  package_id?: string | null;
}

export function orderFormFromLead(lead: Lead, today: string): OrderForm {
  return {
    ...emptyOrderForm(today),
    lead_id: lead.id,
    buddy_name: lead.name ?? '',
    whatsapp: lead.whatsapp ?? '',
    subject: lead.subject ?? '',
    grade: lead.jenjang ?? '',
    notes: lead.notes ?? '',
  };
}

export interface PackageChoice {
  id: string;
  package_name: string;
  category?: string | null;
  kind?: 'paket' | 'lepas' | null;
  session_count: number;
  price: number | string;
}

export function applyPackage(form: OrderForm, pkg: PackageChoice): OrderForm {
  return {
    ...form,
    package_id: pkg.id,
    service_name: pkg.package_name,
    service_category: pkg.category ?? form.service_category,
    kind: pkg.kind ?? 'paket',
    sessions_total: String(pkg.session_count),
    total_price: String(Number(pkg.price)),
  };
}

/** Angka rupiah tulisan Indonesia (titik ribuan, koma desimal); null bila bukan angka. */
export function parseRupiah(text: string): number | null {
  const t = text.trim().replace(/^rp\.?\s*/i, '');
  if (!/^(\d{1,3}(\.\d{3})+|\d+)(,\d{1,2})?$/.test(t)) return null;
  return Number(t.replace(/\./g, '').replace(',', '.'));
}

/** Angka dari database ditampilkan kembali dalam bentuk yang bisa dibaca parseRupiah. */
export function amountText(value: number | string): string {
  return String(Number(value)).replace('.', ',');
}

const wholeNumber = (text: string): number | null => (/^\d+$/.test(text.trim()) ? Number(text.trim()) : null);
const orNull = (text: string): string | null => text.trim() || null;

export function validateOrderForm(form: OrderForm, allocated: number): { errors: Errors<OrderForm>; value: Record<string, unknown> } {
  const errors: Errors<OrderForm> = {};
  const name = form.buddy_name.trim();
  const service = form.service_name.trim();
  const formNo = form.form_no.trim().toUpperCase();
  const sessions = wholeNumber(form.sessions_total);
  const total = parseRupiah(form.total_price);
  const age = wholeNumber(form.age);
  const quota = wholeNumber(form.reschedule_quota);
  const waRaw = form.whatsapp.trim();
  const wa = waRaw ? normalizeWhatsapp(waRaw) : null;

  if (name.length < 2) errors.buddy_name = 'Nama buddy wajib diisi.';
  if (!service) errors.service_name = 'Nama layanan wajib diisi.';
  if (formNo && !/^FO\d{3,}$/.test(formNo)) errors.form_no = 'Bentuknya FO diikuti angka, contoh FO063.';
  if (sessions === null || sessions < 1) errors.sessions_total = 'Isi jumlah sesi, minimal 1.';
  else if (sessions < allocated) errors.sessions_total = `Sudah ada ${allocated} sesi yang dibagikan; jumlahnya tidak boleh kurang dari itu.`;
  if (total === null) errors.total_price = 'Isi total harga, contoh 150.000.';
  if (form.age.trim() && (age === null || age < 3 || age > 99)) errors.age = 'Umur harus angka 3 sampai 99.';
  if (form.reschedule_quota.trim() && quota === null) errors.reschedule_quota = 'Isi angka 0 atau lebih.';
  if (wa && !/^62[0-9]{8,13}$/.test(wa)) errors.whatsapp = 'Nomor WhatsApp belum benar, contoh 0812 3456 7890.';
  if (!form.ordered_at) errors.ordered_at = 'Isi tanggal order.';

  const value: Record<string, unknown> = {
    lead_id: form.lead_id,
    package_id: form.package_id,
    buddy_name: name,
    age,
    grade: orNull(form.grade),
    school: orNull(form.school),
    whatsapp: wa,
    service_category: orNull(form.service_category),
    service_name: service,
    subject: orNull(form.subject),
    kind: form.kind,
    sessions_total: sessions,
    total_price: total,
    price_per_session: total !== null && sessions ? Math.round((total / sessions) * 100) / 100 : 0,
    ordered_at: form.ordered_at,
    notes: orNull(form.notes),
  };
  // Kosong berarti diisi database (nomor FO otomatis; masa berlaku dan kuota dari paket).
  if (formNo) value.form_no = formNo;
  if (form.valid_until) value.valid_until = form.valid_until;
  if (quota !== null) value.reschedule_quota = quota;
  return { errors, value };
}

export interface SessionForm {
  recipient: 'tutor' | 'kas';
  tutor_id: string;
  sessions_count: string;
  session_date: string;
  start_time: string;
  tz: 'WIB' | 'WITA' | 'WIT';
  duration_minutes: string;
  meet_link: string;
  status: SessionStatus;
  date_note: string;
  reschedule_note: string;
}

export function emptySessionForm(): SessionForm {
  return {
    recipient: 'tutor', tutor_id: '', sessions_count: '1', session_date: '', start_time: '', tz: 'WIB',
    duration_minutes: '', meet_link: '', status: 'terjadwal', date_note: '', reschedule_note: '',
  };
}

const isUrl = (text: string) => /^https?:\/\/[^\s/]+\.[^\s]+$/i.test(text);
const withScheme = (text: string) => (/^meet\.google\.com\//i.test(text) ? `https://${text}` : text);

/** remaining = sisa sesi order di luar baris yang sedang diisi. */
export function validateSessionForm(form: SessionForm, remaining: number): { errors: Errors<SessionForm>; value: Record<string, unknown> } {
  const errors: Errors<SessionForm> = {};
  const count = wholeNumber(form.sessions_count);
  const duration = wholeNumber(form.duration_minutes);
  const link = withScheme(form.meet_link.trim());
  const kas = form.recipient === 'kas';

  if (!kas && !form.tutor_id) errors.tutor_id = 'Pilih tutor.';
  if (count === null || count < 1) errors.sessions_count = 'Isi jumlah sesi, minimal 1.';
  else if (form.status !== 'batal' && count > remaining) errors.sessions_count = `Sisa sesi order ini tinggal ${Math.max(remaining, 0)}.`;
  if (form.duration_minutes.trim() && (duration === null || duration < 1)) errors.duration_minutes = 'Isi durasi dalam menit.';
  if (link && !isUrl(link)) errors.meet_link = 'Link belum benar, contoh https://meet.google.com/abc-defg-hij.';

  return {
    errors,
    value: {
      recipient: form.recipient,
      tutor_id: kas ? null : form.tutor_id || null,
      sessions_count: count,
      session_date: form.session_date || null,
      start_time: form.start_time || null,
      tz: form.tz,
      duration_minutes: duration,
      meet_link: link || null,
      status: form.status,
      date_note: orNull(form.date_note),
      reschedule_note: orNull(form.reschedule_note),
    },
  };
}

export function allocatedSessions(sessions: ReadonlyArray<{ id: string; sessions_count: number; status: string }>, excludeId?: string): number {
  return sessions.filter((s) => s.status !== 'batal' && s.id !== excludeId).reduce((a, s) => a + Number(s.sessions_count), 0);
}

/** Jadwal yang sudah ada lalu diubah dihitung sebagai satu reschedule; mengisi jadwal pertama kali tidak. */
export function reschedulePatch(
  before: { session_date: string | null; start_time: string | null; reschedule_count: number },
  after: { session_date: string | null; start_time: string | null }
): { reschedule_count?: number } {
  const hm = (t: string | null) => (t ?? '').slice(0, 5);
  const dateMoved = !!before.session_date && before.session_date !== after.session_date;
  const timeMoved = !!before.start_time && hm(before.start_time) !== hm(after.start_time);
  return dateMoved || timeMoved ? { reschedule_count: Number(before.reschedule_count) + 1 } : {};
}

/** Peringatan (bukan larangan) bila sesi dijadwalkan sebelum order lunas. */
export function unpaidWarning(paymentStatus: string | null | undefined, hasScheduled: boolean): string | null {
  if (!hasScheduled || paymentStatus === 'lunas') return null;
  const state = paymentStatus === 'sebagian' ? 'belum lunas' : 'belum bayar';
  return `Order ini ${state}. Pastikan pembayaran sudah diterima sebelum sesi berjalan.`;
}

export function parseMeetLinks(text: string): { links: string[]; invalid: string[] } {
  const links: string[] = [];
  const invalid: string[] = [];
  for (const line of text.split('\n')) {
    const link = withScheme(line.trim());
    if (!link) continue;
    if (!isUrl(link)) invalid.push(link);
    else if (!links.includes(link)) links.push(link);
  }
  return { links, invalid };
}

export function validateMoney(text: string): { amount?: number; error?: string } {
  const amount = parseRupiah(text);
  return amount !== null && amount > 0 ? { amount } : { error: 'Isi nominal lebih dari 0, contoh 50.000.' };
}

export function orderSaveMessage(error: { code?: string; message?: string }): string {
  const message = error.message ?? '';
  if (error.code === '23505' && message.includes('form_no')) return 'Nomor FO itu sudah dipakai order lain.';
  if (message.includes('payroll_terkunci')) return 'Tidak bisa diubah: sudah masuk gaji yang dibayar.';
  if (message.includes('meet_link')) return 'Database belum diperbarui. Jalankan input-order-1-apply.sql di Supabase.';
  return message || 'Gagal menyimpan.';
}

export interface OrderRecord {
  form_no: string;
  lead_id: string | null;
  package_id: string | null;
  buddy_name: string;
  age: number | null;
  grade: string | null;
  school: string | null;
  whatsapp: string | null;
  service_category: string | null;
  service_name: string;
  subject: string | null;
  kind: 'paket' | 'lepas';
  sessions_total: number;
  total_price: number | string;
  reschedule_quota: number;
  ordered_at: string;
  valid_until: string | null;
  notes: string | null;
}

export function orderFormFromOrder(o: OrderRecord): OrderForm {
  return {
    form_no: o.form_no, lead_id: o.lead_id, package_id: o.package_id, buddy_name: o.buddy_name,
    age: o.age === null ? '' : String(o.age), grade: o.grade ?? '', school: o.school ?? '', whatsapp: o.whatsapp ?? '',
    service_category: o.service_category ?? '', service_name: o.service_name, subject: o.subject ?? '', kind: o.kind,
    sessions_total: String(o.sessions_total), total_price: amountText(o.total_price), reschedule_quota: String(o.reschedule_quota),
    ordered_at: o.ordered_at, valid_until: o.valid_until ?? '', notes: o.notes ?? '',
  };
}

/** Harga hanya dikirim bila total atau jumlah sesi diubah, agar tarif order impor tidak terhitung ulang diam-diam. */
export function orderUpdateValue(value: Record<string, unknown>, before: OrderRecord): Record<string, unknown> {
  const update: Record<string, unknown> = { ...value, valid_until: value.valid_until ?? null };
  if (value.total_price === Number(before.total_price) && value.sessions_total === before.sessions_total) {
    delete update.total_price;
    delete update.price_per_session;
  }
  return update;
}

/** Kategori layanan seperti di rekap Jul-Okt 2026 (SD tidak termasuk layanan online). */
export const SERVICE_CATEGORIES = [
  'Bimbel Reguler / Bundling SMP',
  'Bimbel Reguler / Bundling SMA',
  'Exam Preparation SMA',
  'Bimbel & Exam Preparation Mahasiswa',
  'Satset SNBT',
  'Language Class',
];

/** Nilai lama di luar daftar tetap ditawarkan agar tidak hilang saat order diubah. */
export function categoryChoices(current: string): string[] {
  return !current || SERVICE_CATEGORIES.includes(current) ? SERVICE_CATEGORIES : [...SERVICE_CATEGORIES, current];
}

export const ORDER_SUBJECTS = [
  'Matematika', 'Fisika', 'Kimia', 'Biologi', 'Bahasa Inggris', 'Informatika', 'Ekonomi', 'TPA', 'PK & PM', 'Semua Mapel',
];

/** Mapel disimpan sebagai satu teks dipisah koma: yang ada di daftar menjadi pilihan, sisanya isian "lainnya". */
export function splitSubjects(text: string): { chosen: string[]; other: string } {
  const chosen: string[] = [];
  const other: string[] = [];
  for (const part of text.split(',').map((p) => p.trim()).filter(Boolean)) {
    const known = ORDER_SUBJECTS.find((s) => s.toLowerCase() === part.toLowerCase());
    if (known) chosen.push(known);
    else other.push(part);
  }
  return { chosen, other: other.join(', ') };
}

export function joinSubjects(chosen: string[], other: string): string {
  return [...chosen, other.trim()].filter(Boolean).join(', ');
}
