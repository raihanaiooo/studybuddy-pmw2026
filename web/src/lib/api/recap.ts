import { supabase } from '../supabase';
import { fetchAll } from './fetchAll';
import type { RecapInput } from '../recap';

/** Order yang belum dihapus beserta sesi, penyesuaian, dan pembayarannya. */
export async function fetchRecapData(): Promise<RecapInput> {
  const rows = (table: string, columns: string) =>
    fetchAll(() => supabase.from(table).select(columns).is('deleted_at', null).order('id'));
  const [orders, sessions, adjustments, payments] = await Promise.all([
    rows('orders', 'id, ordered_at, status, service_category'),
    rows('order_sessions', 'order_id, amount, tutor_pct, recipient, status'),
    rows('order_adjustments', 'order_id, kind, amount, tutor_pct, tutor_id'),
    rows('order_payments', 'order_id, amount, paid_at'),
  ]);
  return { orders, sessions, adjustments, payments };
}
