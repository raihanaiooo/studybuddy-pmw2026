/** Payroll dari database menjadi isi slip (tanpa React agar bisa diuji). */
import { todayWib } from './orderView';
import type { Payroll, SlipAdjustment } from './payslip';

const MONTHS = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
];

export function formatPeriod(month: number, year: number): string {
  return `${MONTHS[month - 1]} ${year}`;
}

/** Isian <input type="month">: 'YYYY-MM'. */
export function parseMonth(text: string): { month: number; year: number } | null {
  const found = /^(\d{4})-(0[1-9]|1[0-2])$/.exec(text);
  return found ? { year: Number(found[1]), month: Number(found[2]) } : null;
}

type Amount = number | string;
interface OrderRef {
  buddy_name: string;
  subject: string | null;
  service_name: string;
}

export interface PayrollRows {
  records: Array<{ id: string; period_month: number; period_year: number; tutors: { full_name: string } | null }>;
  sessions: Array<{
    id: string; payroll_id: string; session_date: string | null; date_note: string | null;
    sessions_count: number; rate: Amount; amount: Amount; tutor_pct: Amount; orders: OrderRef;
  }>;
  adjustments: Array<{
    id: string; payroll_id: string; kind: SlipAdjustment['kind']; amount: Amount; tutor_pct: Amount;
    note: string | null; created_at: string; orders: OrderRef;
  }>;
  transfers: Array<{ id: string; payroll_id: string; amount: Amount; transferred_at: string; note: string | null }>;
}

const materi = (o: OrderRef) => o.subject || o.service_name;

export function toPayrolls(rows: PayrollRows): Payroll[] {
  const of = <T extends { payroll_id: string }>(list: T[], id: string) => list.filter((r) => r.payroll_id === id);
  return rows.records
    .map((r) => ({
      id: r.id,
      tutor_name: r.tutors?.full_name ?? 'Tutor',
      month: r.period_month,
      year: r.period_year,
      sessions: of(rows.sessions, r.id).map((s) => ({
        id: s.id, date: s.session_date, date_note: s.date_note, buddy_name: s.orders.buddy_name, materi: materi(s.orders),
        sessions_count: s.sessions_count, rate: Number(s.rate), amount: Number(s.amount), tutor_pct: Number(s.tutor_pct),
      })),
      adjustments: of(rows.adjustments, r.id).map((a) => ({
        id: a.id, date: todayWib(new Date(a.created_at)), kind: a.kind, buddy_name: a.orders.buddy_name, materi: materi(a.orders),
        amount: Number(a.amount), tutor_pct: Number(a.tutor_pct), note: a.note,
      })),
      transfers: of(rows.transfers, r.id)
        .map((t) => ({ id: t.id, amount: Number(t.amount), date: t.transferred_at, note: t.note }))
        .sort((a, b) => a.date.localeCompare(b.date)),
    }))
    .sort((a, b) => a.tutor_name.localeCompare(b.tutor_name));
}

const MESSAGES: Array<[string, string]> = [
  ['transfer_melebihi_hak', 'Nominal melebihi sisa gaji. Muat ulang halaman.'],
  ['payroll_terkunci', 'Payroll ini sudah terkunci karena ada transfer.'],
  ['bukan_admin', 'Hanya admin yang bisa mengelola payroll.'],
  ['bulan_tidak_valid', 'Pilih bulan yang benar.'],
];

export function payrollErrorMessage(error: { code?: string; message?: string }): string {
  const message = error.message ?? '';
  const hit = MESSAGES.find(([code]) => message.includes(code));
  if (hit) return hit[1];
  if (error.code === 'PGRST202') return 'Database belum diperbarui. Jalankan payroll-1-apply.sql di Supabase.';
  return `Payroll gagal diproses: ${message}`;
}
