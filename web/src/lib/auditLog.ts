/** Membaca audit_log menjadi teks yang dipahami admin (tanpa React agar bisa diuji). */
export interface AuditRow {
  id: number;
  table_name: string;
  row_id: string | null;
  action: 'insert' | 'update' | 'delete';
  old_row: Record<string, unknown> | null;
  new_row: Record<string, unknown> | null;
  actor: string | null;
  at: string;
}

export const AUDIT_TABLES: Record<string, string> = {
  orders: 'Order',
  order_sessions: 'Sesi',
  order_payments: 'Pembayaran',
  order_adjustments: 'Penyesuaian',
  order_complaints: 'Komplain',
  payroll_records: 'Payroll',
  payroll_transfers: 'Transfer gaji',
  tutors: 'Tutor',
  tutor_private: 'Data pribadi tutor',
  tutor_applications: 'Pelamar tutor',
  app_settings: 'Pengaturan',
};

const ACTIONS = { insert: 'Tambah', update: 'Ubah', delete: 'Hapus' };
const HIDDEN = new Set(['updated_at', 'updated_by']);

export const tableLabel = (name: string) => AUDIT_TABLES[name] ?? name;
export const actionLabel = (action: AuditRow['action']) => ACTIONS[action];

function text(value: unknown): string {
  if (value === null || value === undefined || value === '') return '-';
  if (typeof value === 'boolean') return value ? 'ya' : 'tidak';
  if (Array.isArray(value)) return value.length ? value.join(', ') : '-';
  return typeof value === 'object' ? JSON.stringify(value) : String(value);
}

export function changedFields(oldRow: AuditRow['old_row'], newRow: AuditRow['new_row']): Array<{ field: string; before: string; after: string }> {
  if (!oldRow || !newRow) return [];
  return Object.keys(newRow)
    .filter((k) => !HIDDEN.has(k) && JSON.stringify(oldRow[k]) !== JSON.stringify(newRow[k]))
    .map((k) => ({ field: k, before: text(oldRow[k]), after: text(newRow[k]) }));
}

export function rowTitle(row: Pick<AuditRow, 'table_name' | 'row_id' | 'old_row' | 'new_row'>): string {
  const data = row.new_row ?? row.old_row ?? {};
  const parts = ['form_no', 'buddy_name', 'full_name', 'key'].map((k) => data[k]).filter(Boolean);
  return parts.length ? parts.join(' · ') : `#${(row.row_id ?? '').slice(0, 8)}`;
}

/** Isian tanggal (WIB) menjadi batas kolom `at`. */
export function dayRange(from: string, to: string): { from: string | null; to: string | null } {
  return {
    from: from ? `${from}T00:00:00+07:00` : null,
    to: to ? `${to}T23:59:59.999+07:00` : null,
  };
}
