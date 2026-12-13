import { supabase } from '../supabase';
import { dayRange, type AuditRow } from '../auditLog';

export const AUDIT_PAGE = 50;

export interface AuditFilter {
  table: string;
  actor: string; // '' semua, 'system' tanpa pelaku, selain itu id admin
  from: string;
  to: string;
}

export async function fetchAudit(filter: AuditFilter, offset: number): Promise<AuditRow[]> {
  let query = supabase.from('audit_log').select('*').order('id', { ascending: false }).range(offset, offset + AUDIT_PAGE - 1);
  if (filter.table) query = query.eq('table_name', filter.table);
  if (filter.actor === 'system') query = query.is('actor', null);
  else if (filter.actor) query = query.eq('actor', filter.actor);
  const range = dayRange(filter.from, filter.to);
  if (range.from) query = query.gte('at', range.from);
  if (range.to) query = query.lte('at', range.to);
  const { data, error } = await query;
  if (error) throw error;
  return data as AuditRow[];
}

export async function fetchAdmins(): Promise<Array<{ id: string; full_name: string | null }>> {
  const { data, error } = await supabase.from('users').select('id, full_name').eq('role', 'admin');
  if (error) throw error;
  return data;
}
