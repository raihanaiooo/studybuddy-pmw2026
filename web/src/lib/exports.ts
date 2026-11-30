/** Isi file ekspor (tanpa React agar bisa diuji). */
import { toCsv } from './csv';
import { describeOrderOrigin, type OrderWithOrigin } from './orderOrigin';
import { orderStatusLabel, paymentLabel, sessionStatusLabel, todayWib } from './orderView';
import type { PaymentRow } from './payments';

type Text = string | null;
type Amount = number | string;

/** Spasi membuat Excel membaca nomor sebagai teks, bukan angka seperti 6,28E+12. */
export function formatPhone(value: string | null | undefined): string {
  return (value ?? '').replace(/^(\d{2})(\d{3})(\d{4})(\d+)$/, '$1 $2 $3 $4');
}

const num = (value: Amount | null | undefined) => (value === null || value === undefined ? null : Number(value));

export type LeadExport = OrderWithOrigin & {
  created_at: string;
  name: Text;
  whatsapp: Text;
  subject: Text;
  jenjang: Text;
  status: Text;
  notes: Text;
};

const LEAD_STATUS: Record<string, string> = { pending: 'Pending', follow_up: 'Follow Up', done: 'Done', cancelled: 'Dibatalkan' };

export function leadsCsv(rows: ReadonlyArray<LeadExport>): string {
  return toCsv(
    ['Tanggal masuk', 'Nama', 'WhatsApp', 'Mapel', 'Jenjang', 'Status', 'Catatan', 'Hasil tes', 'Paket disarankan'],
    rows.map((r) => {
      const origin = describeOrderOrigin(r);
      return [
        todayWib(new Date(r.created_at)), r.name, formatPhone(r.whatsapp), r.subject, r.jenjang,
        r.status ? LEAD_STATUS[r.status] ?? r.status : '', r.notes, origin?.test, origin?.packageName,
      ];
    })
  );
}

export interface OrderExport {
  id: string;
  form_no: string;
  ordered_at: string;
  buddy_name: string;
  whatsapp: Text;
  age: number | null;
  grade: Text;
  school: Text;
  service_category: Text;
  service_name: string;
  subject: Text;
  kind: string;
  status: string;
  sessions_total: number;
  total_price: Amount;
  valid_until: Text;
  notes: Text;
}

export interface OrderSummaryExport {
  order_id: string;
  sessions_done: Amount;
  revenue_total: Amount;
  paid_total: Amount;
  payment_status: Text;
}

export function ordersCsv(orders: ReadonlyArray<OrderExport>, summaries: ReadonlyArray<OrderSummaryExport>): string {
  const byId = new Map(summaries.map((s) => [s.order_id, s]));
  return toCsv(
    ['Nomor FO', 'Tanggal order', 'Buddy', 'WhatsApp', 'Usia', 'Kelas', 'Sekolah/Kampus', 'Kategori', 'Layanan', 'Mapel', 'Jenis',
      'Status', 'Jumlah sesi', 'Sesi selesai', 'Harga order', 'Pendapatan', 'Sudah dibayar', 'Status bayar', 'Berlaku sampai', 'Catatan'],
    orders.map((o) => {
      const s = byId.get(o.id);
      return [
        o.form_no, o.ordered_at, o.buddy_name, formatPhone(o.whatsapp), o.age, o.grade, o.school, o.service_category, o.service_name,
        o.subject, o.kind, orderStatusLabel(o.status), o.sessions_total, num(s?.sessions_done), num(o.total_price),
        num(s?.revenue_total), num(s?.paid_total), s?.payment_status ? paymentLabel(s.payment_status) : '', o.valid_until, o.notes,
      ];
    })
  );
}

export interface SessionExport {
  session_date: Text;
  date_note: Text;
  start_time: Text;
  tz: Text;
  recipient: string;
  tutor_name: Text;
  sessions_count: number;
  rate: Amount;
  amount: Amount;
  tutor_pct: Amount;
  status: string;
  meet_link: Text;
  order: { form_no: string; buddy_name: string; service_name: string; subject: Text };
}

export function sessionsCsv(rows: ReadonlyArray<SessionExport>): string {
  const sorted = [...rows].sort(
    (a, b) => a.order.form_no.localeCompare(b.order.form_no) || (a.session_date ?? '9999').localeCompare(b.session_date ?? '9999')
  );
  return toCsv(
    ['Nomor FO', 'Buddy', 'Layanan', 'Mapel', 'Tanggal', 'Catatan tanggal', 'Jam', 'Zona', 'Tutor', 'Jumlah sesi', 'Harga per sesi',
      'Nilai', 'Bagian tutor (%)', 'Status', 'Link GMeet'],
    sorted.map((s) => [
      s.order.form_no, s.order.buddy_name, s.order.service_name, s.order.subject, s.session_date, s.date_note, s.start_time?.slice(0, 5),
      s.tz, s.recipient === 'kas' ? 'Sesi hangus (kas)' : s.tutor_name, s.sessions_count, num(s.rate), num(s.amount), num(s.tutor_pct),
      sessionStatusLabel(s.status), s.meet_link,
    ])
  );
}

export function paymentsCsv(rows: ReadonlyArray<PaymentRow>): string {
  return toCsv(
    ['Tanggal', 'Nomor FO', 'Buddy', 'Cara bayar', 'Nominal', 'Catatan'],
    [...rows]
      .sort((a, b) => a.paid_at.localeCompare(b.paid_at))
      .map((p) => [p.paid_at, p.form_no, p.buddy_name, p.method, p.amount, p.note])
  );
}
