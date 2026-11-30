/** Aturan di Pengaturan (tanpa React agar bisa diuji). */
export function validateTutorPct(text: string): { value?: number; error?: string } {
  const clean = text.trim().replace(',', '.');
  const value = /^\d{1,3}(\.\d{1,2})?$/.test(clean) ? Number(clean) : NaN;
  return value >= 1 && value <= 100 ? { value } : { error: 'Isi angka 1 sampai 100, contoh 70.' };
}

/** Judul kolom bagian tutor di detail order; persen hanya disebut bila semua sesinya sama. */
export function shareHeading(sessions: ReadonlyArray<{ recipient: string; tutor_pct: number | string }>): string {
  const pcts = new Set(sessions.filter((s) => s.recipient !== 'kas').map((s) => Number(s.tutor_pct)));
  return pcts.size === 1 ? `Bagian tutor (${[...pcts][0]}%)` : 'Bagian tutor';
}
