import { describe, expect, it } from 'vitest';
import { buildSlip, validateTransfer, type Payroll } from './payslip';

const payroll = (over: Partial<Payroll> = {}): Payroll => ({
  id: 'p', tutor_name: 'Tutor Contoh', month: 11, year: 2026, sessions: [], adjustments: [], transfers: [], ...over,
});
const session = { id: 's1', date: '2026-11-03', date_note: null, buddy_name: 'Buddy', materi: 'Fisika', sessions_count: 4, rate: 25000, amount: 100000, tutor_pct: 70 };
const adjustment = { id: 'a1', date: '2026-11-10', buddy_name: 'Buddy', materi: 'Fisika', tutor_pct: 70, note: null };

describe('buildSlip', () => {
  it('memotong bagian tim inti dari sub-total sesi', () => {
    const slip = buildSlip(payroll({ sessions: [session] }));
    expect(slip.lines[0]).toMatchObject({ sessions: 4, rate: 25000, subtotal: 100000, deduction: 30000, due: 70000, note: 'Bagian tim inti 30%' });
    expect(slip).toMatchObject({ totalSessions: 4, totalDue: 70000, transferred: 0, remaining: 70000 });
  });
  it('membulatkan dua desimal per baris seperti database', () => {
    const slip = buildSlip(payroll({ sessions: [{ ...session, amount: 95333.33 }] }));
    expect(slip.lines[0]).toMatchObject({ due: 66733.33, deduction: 28600 });
  });
  it('extend dibagi, bonus penuh untuk tutor, potongan mengurangi hak', () => {
    const slip = buildSlip(payroll({
      sessions: [session],
      adjustments: [
        { ...adjustment, id: 'e', kind: 'extend', amount: 20000 },
        { ...adjustment, id: 'b', kind: 'bonus_tutor', amount: 5000, note: 'Bonus ulasan' },
        { ...adjustment, id: 'd', kind: 'potongan', amount: 10000, note: 'Terlambat' },
      ],
    }));
    expect(slip.lines.slice(1).map((l) => [l.subtotal, l.deduction, l.due, l.note])).toEqual([
      [20000, 6000, 14000, 'Extend, bagian tim inti 30%'],
      [5000, 0, 5000, 'Bonus ulasan'],
      [0, 10000, -10000, 'Terlambat'],
    ]);
    expect(slip.totalDue).toBe(79000);
    expect(slip.totalSessions).toBe(4);
  });
  it('mengurutkan sesi menurut tanggal, yang tanpa tanggal paling akhir', () => {
    const slip = buildSlip(payroll({ sessions: [
      { ...session, id: 'z', date: null, date_note: 'minggu kedua' },
      { ...session, id: 'b', date: '2026-11-20' },
      { ...session, id: 'a', date: '2026-11-01' },
    ] }));
    expect(slip.lines.map((l) => l.key)).toEqual(['a', 'b', 'z']);
    expect(slip.lines[2]).toMatchObject({ date: null, date_note: 'minggu kedua' });
  });
  it('menghitung sisa dari transfer', () => {
    const slip = buildSlip(payroll({ sessions: [session], transfers: [{ id: 't', amount: 50000, date: '2026-11-28' }] }));
    expect(slip).toMatchObject({ transferred: 50000, remaining: 20000 });
  });
});

describe('validateTransfer', () => {
  it('menerima angka sampai sebesar sisa', () => {
    expect(validateTransfer('20.000', 20000)).toEqual({ amount: 20000 });
  });
  it('menolak kosong, nol, dan melebihi sisa', () => {
    expect(validateTransfer('', 20000).error).toBeTruthy();
    expect(validateTransfer('0', 20000).error).toBeTruthy();
    expect(validateTransfer('20.001', 20000).error).toContain('Rp20.000');
  });
});
