/** Tagihan dan riwayat pembayaran untuk menu Pembayaran (tanpa React agar bisa diuji). */
import { formatRupiah } from './orderView';
import { normalizeWhatsapp } from './tutorApplication';

export interface BillOrder {
  id: string;
  form_no: string;
  buddy_name: string;
  whatsapp: string | null;
  service_name: string;
  status: 'progress' | 'done' | 'batal';
  total_price: number;
  ordered_at: string;
}

export interface PaymentRow {
  id: string;
  order_id: string;
  amount: number;
  paid_at: string;
  method: string;
  note: string | null;
  form_no: string;
  buddy_name: string;
}

export interface Bill extends BillOrder {
  billed: number;
  paid: number;
  remaining: number;
}

export function sumAmount(list: ReadonlyArray<number>): number {
  // dijumlahkan dalam sen agar pecahan tidak menyisakan selisih semu
  return list.reduce((a, b) => a + Math.round(b * 100), 0) / 100;
}

/** Sama dengan status bayar di order_summary: tagihan = harga order + extend. Order batal tidak ditagih. */
export function outstandingBills(
  orders: ReadonlyArray<BillOrder>,
  extends_: ReadonlyArray<{ order_id: string; amount: number }>,
  payments: ReadonlyArray<{ order_id: string; amount: number }>
): Bill[] {
  const total = (rows: ReadonlyArray<{ order_id: string; amount: number }>, id: string) =>
    sumAmount(rows.filter((r) => r.order_id === id).map((r) => r.amount));
  return orders
    .filter((o) => o.status !== 'batal')
    .map((o) => {
      const billed = sumAmount([o.total_price, total(extends_, o.id)]);
      const paid = total(payments, o.id);
      return { ...o, billed, paid, remaining: sumAmount([billed, -paid]) };
    })
    .filter((b) => b.remaining > 0)
    .sort((a, b) => a.ordered_at.localeCompare(b.ordered_at) || a.form_no.localeCompare(b.form_no));
}

/** month = 'YYYY-MM' atau 'all'. */
export function paymentsInMonth(rows: ReadonlyArray<PaymentRow>, month: string): PaymentRow[] {
  return rows.filter((r) => month === 'all' || r.paid_at.startsWith(month)).sort((a, b) => b.paid_at.localeCompare(a.paid_at));
}

export function monthOptions(rows: ReadonlyArray<PaymentRow>): string[] {
  return [...new Set(rows.map((r) => r.paid_at.slice(0, 7)))].sort().reverse();
}

export function searchRows<T extends { form_no: string; buddy_name: string }>(rows: ReadonlyArray<T>, query: string): T[] {
  const q = query.trim().toLowerCase();
  return rows.filter((r) => !q || `${r.form_no} ${r.buddy_name}`.toLowerCase().includes(q));
}

export function reminderUrl(bill: Bill): string | null {
  const wa = normalizeWhatsapp((bill.whatsapp ?? '').trim());
  if (!/^62[0-9]{8,13}$/.test(wa)) return null;
  const text =
    `Halo Kak ${bill.buddy_name}, ini pengingat dari Study Buddy untuk order ${bill.form_no} (${bill.service_name}). ` +
    `Sisa pembayaran: ${formatRupiah(bill.remaining)}. Kalau sudah dibayar, mohon kirim buktinya ya. Terima kasih 🙏`;
  return `https://wa.me/${wa}?text=${encodeURIComponent(text)}`;
}
