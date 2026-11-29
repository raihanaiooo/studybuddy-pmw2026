/**
 * Hitungan slip gaji (tanpa React agar bisa diuji).
 * Hak tutor dibulatkan ke rupiah penuh per baris seperti slip asli.
 * generate_payroll di database masih dua desimal: samakan saat disambungkan.
 */
import { parseRupiah } from './orderInput';
import { formatRupiah } from './orderView';

export interface SlipSession {
  id: string;
  date: string | null;
  date_note: string | null;
  buddy_name: string;
  materi: string | null;
  sessions_count: number;
  rate: number;
  amount: number;
  tutor_pct: number;
}

export interface SlipAdjustment {
  id: string;
  date: string;
  kind: 'extend' | 'bonus_tutor' | 'potongan';
  buddy_name: string;
  materi: string | null;
  amount: number;
  tutor_pct: number;
  note: string | null;
}

export interface Transfer {
  id: string;
  amount: number;
  date: string;
}

export interface Payroll {
  id: string;
  tutor_name: string;
  month: number;
  year: number;
  sessions: SlipSession[];
  adjustments: SlipAdjustment[];
  transfers: Transfer[];
}

export interface SlipLine {
  key: string;
  date: string | null;
  date_note: string | null;
  buddy: string;
  materi: string | null;
  sessions: number | null;
  rate: number | null;
  subtotal: number;
  deduction: number;
  due: number;
  note: string;
}

const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;
const tutorShare = (amount: number, pct: number) => Math.round((amount * pct) / 100);
const sum = (list: number[]) => round2(list.reduce((a, b) => a + b, 0));

function sessionLine(s: SlipSession): SlipLine {
  const due = tutorShare(s.amount, s.tutor_pct);
  return {
    key: s.id, date: s.date, date_note: s.date_note, buddy: s.buddy_name, materi: s.materi,
    sessions: s.sessions_count, rate: s.rate, subtotal: s.amount, deduction: round2(s.amount - due), due,
    note: `Bagian tim inti ${100 - s.tutor_pct}%`,
  };
}

function adjustmentLine(a: SlipAdjustment): SlipLine {
  const base = { key: a.id, date: a.date, date_note: null, buddy: a.buddy_name, materi: a.materi, sessions: null, rate: null };
  if (a.kind === 'potongan') return { ...base, subtotal: 0, deduction: a.amount, due: -a.amount, note: a.note || 'Potongan' };
  if (a.kind === 'bonus_tutor') return { ...base, subtotal: a.amount, deduction: 0, due: a.amount, note: a.note || 'Bonus' };
  const due = tutorShare(a.amount, a.tutor_pct);
  return { ...base, subtotal: a.amount, deduction: round2(a.amount - due), due, note: `Extend, bagian tim inti ${100 - a.tutor_pct}%` };
}

export function buildSlip(p: Payroll) {
  // tanpa tanggal diurutkan paling akhir
  const sessions = [...p.sessions].sort((a, b) => (a.date ?? '9999').localeCompare(b.date ?? '9999'));
  const lines = [...sessions.map(sessionLine), ...p.adjustments.map(adjustmentLine)];
  const totalDue = sum(lines.map((l) => l.due));
  const transferred = sum(p.transfers.map((t) => t.amount));
  return {
    lines,
    totalSessions: sum(p.sessions.map((s) => s.sessions_count)),
    totalDue,
    transferred,
    remaining: round2(totalDue - transferred),
  };
}

export function validateTransfer(text: string, remaining: number): { amount?: number; error?: string } {
  const amount = parseRupiah(text);
  if (amount === null || amount <= 0) return { error: 'Isi nominal transfer, contoh 150.000.' };
  if (amount > remaining) return { error: `Melebihi sisa gaji ${formatRupiah(remaining)}.` };
  return { amount };
}
