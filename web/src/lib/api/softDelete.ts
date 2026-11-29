import { supabase } from '../supabase';
import { removalPatch, restorePatch, type SoftDeleteTable } from '../softDelete';

async function patchRow(table: SoftDeleteTable, id: string, patch: Record<string, unknown>): Promise<void> {
  const { data, error } = await supabase.from(table).update(patch).eq('id', id).select('id');
  if (error) throw error;
  // Aturan akses database bisa menolak tanpa galat: tidak ada baris yang berubah.
  if (!data?.length) throw new Error('Tidak ada data yang berubah. Muat ulang halaman lalu coba lagi.');
}

export const removeRow = (table: SoftDeleteTable, id: string) => patchRow(table, id, removalPatch(table, new Date().toISOString()));
export const restoreRow = (table: SoftDeleteTable, id: string) => patchRow(table, id, restorePatch());
