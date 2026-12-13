/**
 * Rekap pendapatan per bulan order, seperti "Rekap Eksekutif" di spreadsheet (tanpa React agar bisa diuji).
 * Uang masuk dihitung menurut tanggal bayar, hanya sebagai pembanding.
 */
import { toCsv } from './csv';
import { formatPeriod } from './payroll';

type Amount = number | string;

export interface RecapInput {
  orders: ReadonlyArray<{ id: string; ordered_at: string; status: string; service_category: string | null }>;
  sessions: ReadonlyArray<{ order_id: string; amount: Amount; tutor_pct: Amount; recipient: string; status: string }>;
  adjustments: ReadonlyArray<{ order_id: string; kind: string; amount: Amount; tutor_pct: Amount | null; tutor_id: string | null }>;
  payments: ReadonlyArray<{ order_id: string; amount: Amount; paid_at: string }>;
}

export interface RecapSums {
  orders: number;
  revenue: number;
  tutor: number;
  share: number;
}

export interface RecapMonth extends RecapSums {
  month: string;
  received: number;
  refund: number;
}

export type RecapCategory = RecapSums & { category: string };

export interface Recap {
  months: RecapMonth[];
  total: Omit<RecapMonth, 'month'>;
  categories: RecapCategory[];
}

export function recapYears(input: RecapInput): number[] {
  const dates = [...input.orders.map((o) => o.ordered_at), ...input.payments.map((p) => p.paid_at)];
  return [...new Set(dates.map((d) => Number(d.slice(0, 4))))].sort((a, b) => b - a);
}

// dijumlahkan dalam sen agar pecahan tidak menyisakan selisih semu
const cents = (value: Amount) => Math.round(Number(value) * 100);
const share = (amount: Amount, pct: Amount) => Math.round((Number(amount) * Number(pct)) / 100) * 100;

interface OrderCents {
  revenue: number;
  tutor: number;
  refund: number;
  counted: boolean;
}

/** month ('YYYY-MM') menyaring rincian kategori saja. */
export function buildRecap(input: RecapInput, year: number, month: string = 'all'): Recap {
  const byId = new Map(input.orders.map((o) => [o.id, o]));
  const values = new Map<string, OrderCents>(
    input.orders.map((o) => [o.id, { revenue: 0, tutor: 0, refund: 0, counted: o.status !== 'batal' }])
  );

  for (const s of input.sessions) {
    const value = values.get(s.order_id);
    const cancelled = byId.get(s.order_id)?.status === 'batal';
    if (!value || s.status === 'batal' || (cancelled && s.status !== 'selesai')) continue;
    value.counted = true;
    value.revenue += cents(s.amount);
    if (s.recipient === 'tutor') value.tutor += share(s.amount, s.tutor_pct);
  }
  for (const a of input.adjustments) {
    const value = values.get(a.order_id);
    if (!value) continue;
    value.counted = true;
    if (a.kind === 'refund') value.refund += cents(a.amount);
    if (a.kind === 'extend') value.revenue += cents(a.amount);
    if (!a.tutor_id) continue;
    if (a.kind === 'extend') value.tutor += share(a.amount, a.tutor_pct ?? 0);
    if (a.kind === 'bonus_tutor') value.tutor += cents(a.amount);
    if (a.kind === 'potongan') value.tutor -= cents(a.amount);
  }

  const months = new Map<string, Omit<RecapMonth, 'share'>>();
  const row = (key: string) => {
    let found = months.get(key);
    if (!found) months.set(key, (found = { month: key, orders: 0, revenue: 0, tutor: 0, received: 0, refund: 0 }));
    return found;
  };
  const categories = new Map<string, Omit<RecapCategory, 'share'>>();
  for (const o of input.orders) {
    const value = values.get(o.id)!;
    const key = o.ordered_at.slice(0, 7);
    if (!value.counted || !key.startsWith(`${year}-`)) continue;
    const m = row(key);
    m.orders += 1;
    m.revenue += value.revenue;
    m.tutor += value.tutor;
    m.refund += value.refund;
    if (month !== 'all' && month !== key) continue;
    const name = o.service_category || 'Tanpa kategori';
    const c = categories.get(name) ?? { category: name, orders: 0, revenue: 0, tutor: 0 };
    categories.set(name, { ...c, orders: c.orders + 1, revenue: c.revenue + value.revenue, tutor: c.tutor + value.tutor });
  }
  for (const p of input.payments) {
    const key = p.paid_at.slice(0, 7);
    if (byId.has(p.order_id) && key.startsWith(`${year}-`)) row(key).received += cents(p.amount);
  }

  const money = <T extends { revenue: number; tutor: number }>(r: T) =>
    ({ ...r, revenue: r.revenue / 100, tutor: r.tutor / 100, share: (r.revenue - r.tutor) / 100 });
  const list = [...months.values()].sort((a, b) => a.month.localeCompare(b.month));
  const sum = (key: 'orders' | 'revenue' | 'tutor' | 'received' | 'refund') => list.reduce((a, m) => a + m[key], 0);

  return {
    months: list.map((m) => ({ ...money(m), received: m.received / 100, refund: m.refund / 100 })),
    total: {
      ...money({ orders: sum('orders'), revenue: sum('revenue'), tutor: sum('tutor') }),
      received: sum('received') / 100,
      refund: sum('refund') / 100,
    },
    categories: [...categories.values()].map(money).sort((a, b) => b.revenue - a.revenue),
  };
}

export function monthLabel(key: string): string {
  return formatPeriod(Number(key.slice(5, 7)), Number(key.slice(0, 4)));
}

export function recapCsv(recap: Recap): string {
  const cells = (label: string, m: Recap['total']) => [label, m.orders, m.revenue, m.tutor, m.share, m.received, m.refund];
  return toCsv(
    ['Bulan', 'Order', 'Pendapatan', 'Hak tutor', 'Study Buddy', 'Uang masuk', 'Refund'],
    [...recap.months.map((m) => cells(monthLabel(m.month), m)), cells('Total', recap.total)]
  );
}
