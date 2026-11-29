/** Penyaringan dan pengelompokan sesi untuk menu Jadwal (tanpa React agar bisa diuji). */

export interface ScheduleRow {
  id: string;
  session_date: string | null;
  start_time: string | null;
  status: 'terjadwal' | 'selesai' | 'batal';
  recipient: 'tutor' | 'kas';
  tutor_name: string | null;
  order: { form_no: string; buddy_name: string; service_name: string; subject: string | null; status: string };
}

export type ScheduleTab = 'today' | 'week' | 'overdue' | 'upcoming' | 'all';

const addDays = (date: string, days: number): string => {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
};

/** Senin sampai Minggu yang memuat tanggal itu (YYYY-MM-DD). */
export function weekRange(today: string): { from: string; to: string } {
  const sinceMonday = (new Date(`${today}T00:00:00Z`).getUTCDay() + 6) % 7;
  const from = addDays(today, -sinceMonday);
  return { from, to: addDays(from, 6) };
}

/** Sesi yang masih perlu diperhatikan: bukan batal, bukan sesi hangus, dan ordernya tidak batal. */
const isActive = (r: ScheduleRow) => r.status !== 'batal' && r.recipient !== 'kas' && r.order.status !== 'batal';

export function filterSchedule<T extends ScheduleRow>(rows: readonly T[], tab: ScheduleTab, today: string, search: string): T[] {
  const q = search.trim().toLowerCase();
  const week = weekRange(today);
  return rows.filter((r) => {
    if (q && !`${r.tutor_name ?? ''} ${r.order.buddy_name} ${r.order.form_no} ${r.order.subject ?? ''}`.toLowerCase().includes(q)) return false;
    if (tab === 'all') return true;
    if (!isActive(r)) return false;
    const d = r.session_date;
    if (tab === 'today') return d === today;
    if (tab === 'week') return !!d && d >= week.from && d <= week.to;
    if (tab === 'overdue') return r.status === 'terjadwal' && !!d && d < today;
    return r.status === 'terjadwal' && (!d || d >= today);
  });
}

export function groupByDate<T extends ScheduleRow>(rows: readonly T[], dir: 'asc' | 'desc'): Array<{ date: string | null; rows: T[] }> {
  const map = new Map<string | null, T[]>();
  for (const r of rows) {
    const list = map.get(r.session_date);
    if (list) list.push(r);
    else map.set(r.session_date, [r]);
  }
  const sign = dir === 'asc' ? 1 : -1;
  return [...map.entries()]
    .sort(([a], [b]) => (a === null ? 1 : b === null ? -1 : sign * a.localeCompare(b)))
    .map(([date, list]) => ({ date, rows: list.sort((x, y) => (x.start_time ?? '99').localeCompare(y.start_time ?? '99')) }));
}
