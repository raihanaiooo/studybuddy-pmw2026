const PAGE = 1000;

/** Ambil semua baris; Supabase membatasi satu permintaan, jadi dibaca per halaman agar tidak terpotong. */
export async function fetchAll(query: () => any): Promise<any[]> {
  const rows: any[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await query().range(from, from + PAGE - 1);
    if (error) throw error;
    rows.push(...(data ?? []));
    if ((data ?? []).length < PAGE) return rows;
  }
}
