import { supabase } from '../supabase';
import type { BillOrder, PaymentRow } from '../payments';

export interface PaymentData {
  orders: BillOrder[];
  extends_: Array<{ order_id: string; amount: number }>;
  payments: PaymentRow[];
}

/** Order, extend, dan pembayaran yang belum dihapus. */
export async function fetchPaymentData(): Promise<PaymentData> {
  const [orders, adjustments, payments] = await Promise.all([
    supabase.from('orders').select('id, form_no, buddy_name, whatsapp, service_name, status, total_price, ordered_at').is('deleted_at', null),
    supabase.from('order_adjustments').select('order_id, amount').eq('kind', 'extend').is('deleted_at', null),
    supabase
      .from('order_payments')
      .select('id, order_id, amount, paid_at, method, note, orders!inner(form_no, buddy_name, deleted_at)')
      .is('deleted_at', null)
      .is('orders.deleted_at', null),
  ]);
  for (const r of [orders, adjustments, payments]) if (r.error) throw r.error;
  return {
    orders: (orders.data ?? []).map((o: any) => ({ ...o, total_price: Number(o.total_price) })),
    extends_: (adjustments.data ?? []).map((a: any) => ({ order_id: a.order_id, amount: Number(a.amount) })),
    payments: (payments.data ?? []).map(({ orders: o, ...p }: any) => ({
      ...p,
      amount: Number(p.amount),
      form_no: o.form_no,
      buddy_name: o.buddy_name,
    })),
  };
}
