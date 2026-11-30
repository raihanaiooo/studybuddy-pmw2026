import { supabase } from '../supabase';
import { ordersCsv, paymentsCsv, sessionsCsv } from '../exports';

const PAGE = 1000;

/** Ambil semua baris; Supabase membatasi satu permintaan, jadi dibaca per halaman agar cadangan tidak terpotong. */
async function fetchAll(query: () => any): Promise<any[]> {
  const rows: any[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await query().range(from, from + PAGE - 1);
    if (error) throw error;
    rows.push(...(data ?? []));
    if ((data ?? []).length < PAGE) return rows;
  }
}

export type ExportKind = 'order' | 'sesi' | 'pembayaran';

/** Isi CSV dari data yang belum dihapus, beserta jumlah barisnya. */
export async function buildExport(kind: ExportKind): Promise<{ csv: string; count: number }> {
  if (kind === 'order') {
    const [orders, summaries] = await Promise.all([
      fetchAll(() => supabase.from('orders').select('*').is('deleted_at', null).order('form_no').order('id')),
      fetchAll(() => supabase.from('order_summary').select('order_id, sessions_done, revenue_total, paid_total, payment_status').order('order_id')),
    ]);
    return { csv: ordersCsv(orders, summaries), count: orders.length };
  }
  if (kind === 'sesi') {
    const rows = await fetchAll(() =>
      supabase
        .from('order_sessions')
        .select('*, tutors(full_name), orders!inner(form_no, buddy_name, service_name, subject, deleted_at)')
        .is('deleted_at', null)
        .is('orders.deleted_at', null)
        .order('id')
    );
    return { csv: sessionsCsv(rows.map(({ tutors, orders, ...s }) => ({ ...s, tutor_name: tutors?.full_name ?? null, order: orders }))), count: rows.length };
  }
  const rows = await fetchAll(() =>
    supabase
      .from('order_payments')
      .select('*, orders!inner(form_no, buddy_name, deleted_at)')
      .is('deleted_at', null)
      .is('orders.deleted_at', null)
      .order('id')
  );
  return {
    csv: paymentsCsv(rows.map(({ orders, ...p }) => ({ ...p, amount: Number(p.amount), form_no: orders.form_no, buddy_name: orders.buddy_name }))),
    count: rows.length,
  };
}
