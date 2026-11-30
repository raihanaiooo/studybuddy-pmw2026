import { supabase } from '../supabase';
import { toPayrolls } from '../payroll';
import type { Payroll } from '../payslip';

const ORDER = 'orders(buddy_name, subject, service_name)';

/** Payroll bulan itu beserta sesi, penyesuaian, dan transfernya. */
export async function fetchPayrolls(month: number, year: number): Promise<Payroll[]> {
  const records = await supabase
    .from('payroll_records')
    .select('id, period_month, period_year, tutors(full_name)')
    .eq('source', 'order')
    .eq('period_month', month)
    .eq('period_year', year);
  if (records.error) throw records.error;
  const ids = (records.data ?? []).map((r) => r.id);
  if (ids.length === 0) return [];
  const [sessions, adjustments, transfers] = await Promise.all([
    supabase.from('order_sessions').select(`*, ${ORDER}`).in('payroll_id', ids).is('deleted_at', null),
    supabase.from('order_adjustments').select(`*, ${ORDER}`).in('payroll_id', ids).is('deleted_at', null),
    supabase.from('payroll_transfers').select('*').in('payroll_id', ids).is('deleted_at', null),
  ]);
  for (const r of [sessions, adjustments, transfers]) if (r.error) throw r.error;
  return toPayrolls({
    records: records.data as any,
    sessions: sessions.data as any,
    adjustments: adjustments.data as any,
    transfers: transfers.data as any,
  });
}

/** Hitung (atau hitung ulang) payroll bulan itu di database. Payroll yang sudah ada transfer tidak berubah. */
export async function generatePayroll(month: number, year: number): Promise<void> {
  const { error } = await supabase.rpc('generate_payroll', { p_month: month, p_year: year });
  if (error) throw error;
}

export async function addTransfer(payrollId: string, amount: number, date: string): Promise<void> {
  const { error } = await supabase.from('payroll_transfers').insert({ payroll_id: payrollId, amount, transferred_at: date });
  if (error) throw error;
}

export async function removeTransfer(id: string): Promise<void> {
  const { error } = await supabase.from('payroll_transfers').update({ deleted_at: new Date().toISOString() }).eq('id', id);
  if (error) throw error;
}
