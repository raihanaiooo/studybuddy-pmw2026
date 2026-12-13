import { describe, expect, it } from 'vitest';
import { availabilityErrorMessage, availabilityState, validateAvailability, type Availability } from './availability';

const now = new Date('2026-12-30T10:00:00Z');
const daysAgo = (n: number) => new Date(now.getTime() - n * 86_400_000).toISOString();
const today = '2026-12-14';
const dasar: Availability = { tz: 'WIB', subjects: ['fis'], weekly: [{ weekday: 1, start: '09:00', end: '11:00' }], dates: [] };
const dengan = (patch: Partial<Availability>) => validateAvailability({ ...dasar, ...patch }, today);

describe('availabilityState', () => {
  it('kosong, aktif sampai 14 hari, lalu basi', () => {
    expect(availabilityState(null, now)).toBe('kosong');
    expect(availabilityState(daysAgo(14), now)).toBe('aktif');
    expect(availabilityState(daysAgo(15), now)).toBe('basi');
  });
});

describe('validateAvailability', () => {
  it('rentang yang bersambung diterima', () => {
    expect(dengan({ weekly: [{ weekday: 1, start: '09:00', end: '11:00' }, { weekday: 1, start: '11:00', end: '12:00' }] })).toBeNull();
  });
  it('rentang bertumpuk ditolak, mingguan maupun per tanggal', () => {
    expect(dengan({ weekly: [{ weekday: 1, start: '09:00', end: '11:00' }, { weekday: 1, start: '10:00', end: '12:00' }] })).toMatch(/bertumpuk/);
    const tambah = { date: today, kind: 'tambah' as const };
    expect(dengan({ dates: [{ ...tambah, start: '09:00', end: '11:00' }, { ...tambah, start: '10:00', end: '12:00' }] })).toMatch(/bertumpuk/);
  });
  it('jam selesai harus setelah jam mulai, dan keduanya diisi', () => {
    expect(dengan({ weekly: [{ weekday: 1, start: '11:00', end: '10:00' }] })).toMatch(/Jam selesai/);
    expect(dengan({ weekly: [{ weekday: 1, start: '', end: '10:00' }] })).toMatch(/Isi jam/);
    expect(dengan({ dates: [{ date: today, kind: 'tambah' }] })).toMatch(/Isi jam/);
  });
  it('mapel wajib', () => expect(dengan({ subjects: [] })).toMatch(/mapel/i));
  it('tanggal kosong, lampau, atau lebih dari 90 hari ditolak', () => {
    for (const date of ['', '2026-12-13', '2027-03-15']) expect(dengan({ dates: [{ date, kind: 'libur' }] })).toMatch(/Tanggal/);
    expect(dengan({ dates: [{ date: '2027-03-14', kind: 'libur' }] })).toBeNull();
  });
});

describe('availabilityErrorMessage', () => {
  it('menerjemahkan kode server', () => {
    expect(availabilityErrorMessage('jam_bertumpuk')).toMatch(/bertumpuk/);
    expect(availabilityErrorMessage('bukan_tutor')).toMatch(/admin/);
    expect(availabilityErrorMessage('lain')).toMatch(/Belum bisa disimpan/);
  });
});
