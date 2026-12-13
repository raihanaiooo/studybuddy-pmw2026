/** Jam kosong tutor (tanpa React agar bisa diuji). Aturannya mengikuti save_my_availability. */
export type Tz = 'WIB' | 'WITA' | 'WIT';
export interface WeeklySlot { weekday: number; start: string; end: string }
export interface DateSlot { date: string; kind: 'libur' | 'tambah'; start?: string; end?: string }
export interface Availability { tz: Tz; subjects: string[]; weekly: WeeklySlot[]; dates: DateSlot[] }

export const DAY_NAMES = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu'];
export const STALE_DAYS = 14;

export const addDays = (date: string, days: number) => new Date(Date.parse(`${date}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);

function rangeProblem(ranges: Array<{ start?: string; end?: string }>, where: string): string | null {
  for (const r of ranges) {
    if (!r.start || !r.end) return `Isi jam mulai dan selesai (${where}).`;
    if (r.end <= r.start) return `Jam selesai harus setelah jam mulai (${where}).`;
  }
  const sorted = [...ranges].sort((a, b) => a.start!.localeCompare(b.start!));
  return sorted.some((r, i) => i > 0 && r.start! < sorted[i - 1].end!) ? `Jam bertumpuk (${where}).` : null;
}

export function validateAvailability(a: Availability, today: string): string | null {
  if (a.subjects.length === 0) return 'Pilih minimal satu mapel.';
  for (let day = 1; day <= 7; day++) {
    const problem = rangeProblem(a.weekly.filter((s) => s.weekday === day), DAY_NAMES[day - 1]);
    if (problem) return problem;
  }
  const last = addDays(today, 90);
  if (a.dates.some((d) => !d.date || d.date < today || d.date > last)) return 'Tanggal harus antara hari ini dan 90 hari ke depan.';
  for (const date of new Set(a.dates.map((d) => d.date))) {
    const problem = rangeProblem(a.dates.filter((d) => d.date === date && d.kind === 'tambah'), date);
    if (problem) return problem;
  }
  return null;
}

export function availabilityState(confirmedAt: string | null, now: Date): 'kosong' | 'aktif' | 'basi' {
  if (!confirmedAt) return 'kosong';
  return now.getTime() - Date.parse(confirmedAt) > STALE_DAYS * 86_400_000 ? 'basi' : 'aktif';
}

const ERRORS: Array<[string, string]> = [
  ['bukan_tutor', 'Akun ini belum terhubung ke data tutor aktif. Hubungi admin.'],
  ['jam_bertumpuk', 'Ada jam yang bertumpuk.'],
  ['jam_tidak_valid', 'Ada jam yang belum benar.'],
  ['tanggal_tidak_valid', 'Tanggal harus antara hari ini dan 90 hari ke depan.'],
  ['mapel_kosong', 'Pilih minimal satu mapel.'],
  ['zona_tidak_valid', 'Pilih zona waktu.'],
];

export function availabilityErrorMessage(raw: string): string {
  return ERRORS.find(([code]) => raw.includes(code))?.[1] ?? 'Belum bisa disimpan. Coba lagi sebentar lagi.';
}
