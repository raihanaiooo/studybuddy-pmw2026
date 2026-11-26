import { supabase } from '../supabase';

export interface OrderRow {
  id: string;
  form_no: string;
  buddy_name: string;
  service_category: string | null;
  service_name: string;
  subject: string | null;
  kind: 'paket' | 'lepas';
  status: 'progress' | 'done' | 'batal';
  sessions_total: number;
  total_price: number;
  ordered_at: string;
  // dari order_summary
  sessions_done: number;
  revenue_total: number;
  paid_total: number;
  payment_status: string | null;
  is_expired: boolean;
}

export async function fetchOrders(): Promise<OrderRow[]> {
  const { data, error } = await supabase
    .from('orders')
    .select('id, form_no, buddy_name, service_category, service_name, subject, kind, status, sessions_total, total_price, ordered_at')
    .is('deleted_at', null)
    .order('ordered_at', { ascending: false });
  if (error) throw error;
  const { data: sums, error: sErr } = await supabase
    .from('order_summary')
    .select('order_id, sessions_done, revenue_total, paid_total, payment_status, is_expired');
  if (sErr) throw sErr;
  const byId = new Map((sums ?? []).map((s: any) => [s.order_id, s]));
  return (data ?? []).map((o: any) => {
    const s: any = byId.get(o.id) ?? {};
    return {
      ...o,
      total_price: Number(o.total_price),
      sessions_done: Number(s.sessions_done ?? 0),
      revenue_total: Number(s.revenue_total ?? 0),
      paid_total: Number(s.paid_total ?? 0),
      payment_status: s.payment_status ?? null,
      is_expired: !!s.is_expired,
    } as OrderRow;
  });
}

export interface OrderDetail {
  order: any;
  summary: any;
  sessions: any[];
  adjustments: any[];
  payments: any[];
}

export async function fetchOrderDetail(id: string): Promise<OrderDetail | null> {
  const { data: order, error } = await supabase.from('orders').select('*').eq('id', id).is('deleted_at', null).maybeSingle();
  if (error) throw error;
  if (!order) return null;
  const [sum, ses, adj, pay] = await Promise.all([
    supabase.from('order_summary').select('*').eq('order_id', id).maybeSingle(),
    supabase.from('order_sessions').select('*, tutors(full_name)').eq('order_id', id).is('deleted_at', null).order('created_at', { ascending: true }),
    supabase.from('order_adjustments').select('*, tutors(full_name)').eq('order_id', id).is('deleted_at', null).order('created_at', { ascending: true }),
    supabase.from('order_payments').select('*').eq('order_id', id).is('deleted_at', null).order('paid_at', { ascending: true }),
  ]);
  for (const r of [sum, ses, adj, pay]) if (r.error) throw r.error;
  return { order, summary: sum.data, sessions: ses.data ?? [], adjustments: adj.data ?? [], payments: pay.data ?? [] };
}

// ---------- Input dari web admin. Penghapusan selalu lewat deleted_at. ----------

export interface TutorChoice {
  id: string;
  full_name: string;
  meet_links: string[];
}

/** Tutor yang bisa ditugaskan, beserta link GMeet tetapnya. */
export async function fetchTutorChoices(): Promise<TutorChoice[]> {
  const [tutors, priv] = await Promise.all([
    supabase.from('tutors').select('id, full_name').order('full_name'),
    supabase.from('tutor_private').select('*'),
  ]);
  if (tutors.error) throw tutors.error;
  if (priv.error) throw priv.error;
  const links = new Map((priv.data ?? []).map((p: any) => [p.tutor_id, p.meet_links ?? []]));
  return (tutors.data ?? []).map((t: any) => ({ id: t.id, full_name: t.full_name, meet_links: links.get(t.id) ?? [] }));
}

export async function createOrder(value: Record<string, unknown>): Promise<string> {
  const { data, error } = await supabase.from('orders').insert(value).select('id').single();
  if (error) throw error;
  return data.id as string;
}

export async function updateOrder(id: string, value: Record<string, unknown>): Promise<void> {
  const { error } = await supabase.from('orders').update(value).eq('id', id);
  if (error) throw error;
}

export type ChildTable = 'order_sessions' | 'order_adjustments' | 'order_payments';

export async function softDelete(table: ChildTable | 'orders', id: string): Promise<void> {
  const { error } = await supabase.from(table).update({ deleted_at: new Date().toISOString() }).eq('id', id);
  if (error) throw error;
}

export async function insertOrderRow(table: ChildTable, value: Record<string, unknown>): Promise<void> {
  const { error } = await supabase.from(table).insert(value);
  if (error) throw error;
}

export async function updateSession(id: string, value: Record<string, unknown>): Promise<void> {
  const { error } = await supabase.from('order_sessions').update(value).eq('id', id);
  if (error) throw error;
}

export async function fetchLead(id: string) {
  const { data, error } = await supabase.from('manual_orders').select('*').eq('id', id).maybeSingle();
  if (error) throw error;
  return data;
}

/** Order yang sudah dibuat dari tiap calon pelanggan (lead_id -> order). */
export async function fetchOrdersByLead(): Promise<Map<string, { id: string; form_no: string }>> {
  const { data, error } = await supabase.from('orders').select('id, form_no, lead_id').not('lead_id', 'is', null).is('deleted_at', null);
  if (error) throw error;
  return new Map((data ?? []).map((o: any) => [o.lead_id, { id: o.id, form_no: o.form_no }]));
}

export async function markLeadDone(id: string): Promise<void> {
  const { error } = await supabase.from('manual_orders').update({ status: 'done' }).eq('id', id);
  if (error) throw error;
}
