import { describe, expect, it } from 'vitest';
import { shareHeading, validateTutorPct } from './settings';

describe('validateTutorPct', () => {
  it('menerima persen 1 sampai 100, koma boleh', () => {
    expect(validateTutorPct('70')).toEqual({ value: 70 });
    expect(validateTutorPct(' 72,5 ')).toEqual({ value: 72.5 });
    expect(validateTutorPct('100')).toEqual({ value: 100 });
  });
  it('menolak kosong, nol, lebih dari 100, dan bukan angka', () => {
    for (const text of ['', '0', '101', '-70', '70%', 'tujuh', '70,555']) expect(validateTutorPct(text).error).toBeTruthy();
  });
});

describe('shareHeading', () => {
  const s = (tutor_pct: number | string, recipient = 'tutor') => ({ tutor_pct, recipient });
  it('menyebut persen bila semua sesi tutor sama', () => {
    expect(shareHeading([s('70.00'), s(70), s(0, 'kas')])).toBe('Bagian tutor (70%)');
  });
  it('tanpa persen bila berbeda atau belum ada sesi', () => {
    expect(shareHeading([s(70), s(80)])).toBe('Bagian tutor');
    expect(shareHeading([])).toBe('Bagian tutor');
  });
});
