/** Penerimaan pelamar jadi tutor tanpa akun (tanpa React agar bisa diuji). */
import { parseRupiah } from './orderInput';

export function validateTutorPrice(text: string): { price?: number; error?: string } {
  const price = parseRupiah(text);
  return price === null || price <= 0 ? { error: 'Harga harus angka lebih dari nol, contoh 75.000.' } : { price };
}

export function acceptErrorMessage(error: { code?: string; message?: string }): string {
  const message = error.message ?? '';
  if (message.includes('pelamar_tidak_valid')) return 'Pelamar ini sudah diproses. Muat ulang halaman.';
  if (message.includes('bukan_admin')) return 'Hanya admin yang bisa menerima pelamar.';
  if (message.includes('harga_tidak_valid')) return 'Harga harus lebih dari nol.';
  if (error.code === 'PGRST202') return 'Database belum diperbarui. Jalankan operasional-1-apply.sql di Supabase.';
  return `Pelamar belum bisa diterima: ${message}`;
}

/** Dokumen pelamar yang diterima tetap berada di bucket pendaftaran (kolom storage_bucket). */
export function documentLocation(fileUrl: string, storageBucket?: string | null): { bucket: string; path: string } {
  const bucket = storageBucket || 'documents';
  const marker = `/${bucket}/`;
  const at = fileUrl.indexOf(marker);
  return { bucket, path: at >= 0 ? fileUrl.substring(at + marker.length) : fileUrl };
}
