import { describe, expect, it } from 'vitest';
import { formatPeriod, parseMonth, payrollErrorMessage, toPayrolls, type PayrollRows } from './payroll';
import { buildSlip } from './payslip';

const rows = (over: Partial<PayrollRows> = {}): PayrollRows => ({
  records: [
    { id: 'p2', period_month: 11, period_year: 2026, tutors: { full_name: 'Zaki' } },
    { id: 'p1', period_month: 11, period_year: 2026, tutors: { full_name: 'Ana' } },
  ],
  sessions: [
    { id: 's1', payroll_id: 'p1', session_date: '2026-11-03', date_note: null, sessions_count: 1, rate: '23833.33', amount: '23833.33', tutor_pct: '70.00', orders: { buddy_name: 'Budi', subject: null, service_name: 'Paket' } },
    { id: 's2', payroll_id: 'p2', session_date: null, date_note: 'minggu 2', sessions_count: 2, rate: 38000, amount: 76000, tutor_pct: 70, orders: { buddy_name: 'Sari', subject: 'Kimia', service_name: 'Paket' } },
  ],
  adjustments: [
    { id: 'a1', payroll_id: 'p1', kind: 'bonus_tutor', amount: '30000.00', tutor_pct: '100.00', note: 'Bonus', created_at: '2026-11-08T20:00:00Z', orders: { buddy_name: 'Budi', subject: 'Fisika', service_name: 'Paket' } },
  ],
  transfers: [
    { id: 't2', payroll_id: 'p1', amount: '1000.00', transferred_at: '2026-11-20', note: 'kedua' },
    { id: 't1', payroll_id: 'p1', amount: '2000.00', transferred_at: '2026-11-10', note: null },
  ],
  ...over,
});

describe('toPayrolls', () => {
  it('mengelompokkan baris database per tutor, urut nama', () => {
    const [ana, zaki] = toPayrolls(rows());
    expect([ana.tutor_name, zaki.tutor_name]).toEqual(['Ana', 'Zaki']);
    expect(ana).toMatchObject({ id: 'p1', month: 11, year: 2026 });
    expect(ana.sessions).toEqual([{ id: 's1', date: '2026-11-03', date_note: null, buddy_name: 'Budi', materi: 'Paket', sessions_count: 1, rate: 23833.33, amount: 23833.33, tutor_pct: 70 }]);
    expect(zaki.sessions[0]).toMatchObject({ materi: 'Kimia', date: null, date_note: 'minggu 2' });
  });
  it('tanggal penyesuaian memakai WIB, transfer urut tanggal', () => {
    const [ana] = toPayrolls(rows());
    expect(ana.adjustments[0]).toEqual({ id: 'a1', date: '2026-11-09', kind: 'bonus_tutor', buddy_name: 'Budi', materi: 'Fisika', amount: 30000, tutor_pct: 100, note: 'Bonus' });
    expect(ana.transfers.map((t) => t.id)).toEqual(['t1', 't2']);
  });
  it('menghasilkan slip dengan angka yang sama dengan database', () => {
    const [ana] = toPayrolls(rows());
    expect(buildSlip(ana)).toMatchObject({ totalDue: 46683, transferred: 3000, remaining: 43683 });
  });
});

describe('parseMonth', () => {
  it('membaca isian bulan', () => {
    expect(parseMonth('2026-11')).toEqual({ month: 11, year: 2026 });
  });
  it('menolak isian kosong atau salah', () => {
    for (const text of ['', '2026', '2026-13', '11-2026']) expect(parseMonth(text)).toBeNull();
  });
});

describe('formatPeriod', () => {
  it('menyebut nama bulan', () => {
    expect(formatPeriod(11, 2026)).toBe('November 2026');
  });
});

describe('payrollErrorMessage', () => {
  it('menerjemahkan kode database', () => {
    expect(payrollErrorMessage({ message: 'transfer_melebihi_hak' })).toContain('melebihi');
    expect(payrollErrorMessage({ message: 'bukan_admin' })).toContain('admin');
    expect(payrollErrorMessage({ message: 'payroll_terkunci' })).toContain('terkunci');
    expect(payrollErrorMessage({ code: 'PGRST202', message: 'Could not find' })).toContain('payroll-1-apply.sql');
  });
  it('meneruskan pesan lain', () => {
    expect(payrollErrorMessage({ message: 'jaringan putus' })).toContain('jaringan putus');
  });
});
