/** Hapus aman: baris hanya ditandai deleted_at sehingga bisa dipulihkan (tanpa React agar bisa diuji). */

export type SoftDeleteTable = 'manual_orders' | 'testimonials' | 'universities';

/** Kolom tayang di landing page; konten yang dihapus ikut disembunyikan. */
const VISIBLE_FIELD: Partial<Record<SoftDeleteTable, string>> = { testimonials: 'is_published', universities: 'is_active' };

export function removalPatch(table: SoftDeleteTable, now: string): Record<string, unknown> {
  const field = VISIBLE_FIELD[table];
  return field ? { deleted_at: now, [field]: false } : { deleted_at: now };
}

export function restorePatch() {
  return { deleted_at: null };
}

export function splitDeleted<T extends { deleted_at?: string | null }>(rows: ReadonlyArray<T>): { active: T[]; deleted: T[] } {
  return { active: rows.filter((r) => !r.deleted_at), deleted: rows.filter((r) => !!r.deleted_at) };
}

export function softDeleteMessage(error: { code?: string; message?: string }): string {
  const message = error.message ?? '';
  if (message.includes('deleted_at')) return 'Database belum diperbarui. Jalankan hapus-aman-1-apply.sql di Supabase.';
  return message || 'Perubahan belum tersimpan.';
}
