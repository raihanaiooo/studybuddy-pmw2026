import { describe, expect, it } from 'vitest';
import { buildRecap, recapCsv, recapYears, type RecapInput } from './recap';

const order = (id: string, ordered_at: string, over: Partial<RecapInput['orders'][number]> = {}) =>
  ({ id, ordered_at, status: 'done', service_category: 'Bimbel', ...over });
const session = (order_id: string, amount: number | string, over: Partial<RecapInput['sessions'][number]> = {}) =>
  ({ order_id, amount, tutor_pct: 70, recipient: 'tutor', status: 'selesai', ...over });
const input = (over: Partial<RecapInput> = {}): RecapInput => ({
  orders: [order('jul', '2026-07-02'), order('agu', '2026-08-05', { service_category: 'English' })],
  sessions: [], adjustments: [], payments: [], ...over,
});

describe('buildRecap', () => {
  it('pendapatan dan hak tutor menurut bulan order, hak dibulatkan per baris', () => {
    const r = buildRecap(input({
      sessions: [
        session('jul', '23833.33'), session('jul', 38000, { status: 'terjadwal' }),
        session('jul', 50000, { status: 'batal' }), session('jul', 24000, { recipient: 'kas' }),
        session('agu', 100000),
      ],
    }), 2026);
    expect(r.months.map((m) => m.month)).toEqual(['2026-07', '2026-08']);
    // 23.833,33 + 38.000 + 24.000; hak 16.683 + 26.600; sesi kas seluruhnya untuk Study Buddy
    expect(r.months[0]).toMatchObject({ orders: 1, revenue: 85833.33, tutor: 43283, share: 42550.33 });
    expect(r.months[1]).toMatchObject({ revenue: 100000, tutor: 70000, share: 30000 });
    expect(r.total).toMatchObject({ orders: 2, revenue: 185833.33, tutor: 113283, share: 72550.33 });
  });

  it('extend, bonus, dan potongan ikut bulan order; refund hanya dicatat', () => {
    const adj = (kind: string, amount: number, tutor_id: string | null = 't', tutor_pct: number | null = 70) =>
      ({ order_id: 'jul', kind, amount, tutor_id, tutor_pct });
    const r = buildRecap(input({
      sessions: [session('jul', 100000)],
      adjustments: [adj('extend', 15000), adj('extend', 1000, null), adj('bonus_tutor', 30000), adj('potongan', 5000), adj('refund', 76000, null)],
    }), 2026);
    // hak: 70.000 + 10.500 + 30.000 - 5.000; extend tanpa tutor seluruhnya untuk Study Buddy
    expect(r.months[0]).toMatchObject({ revenue: 116000, tutor: 105500, share: 10500, refund: 76000 });
  });

  it('order batal hanya menghitung sesi yang sudah terlaksana', () => {
    const r = buildRecap(input({
      orders: [order('b', '2026-07-02', { status: 'batal' })],
      sessions: [session('b', 40000), session('b', 40000, { status: 'terjadwal' })],
    }), 2026);
    expect(r.months[0]).toMatchObject({ revenue: 40000, tutor: 28000 });
  });

  it('order batal tanpa sesi terlaksana tidak dihitung', () => {
    const r = buildRecap(input({ orders: [order('b', '2026-07-02', { status: 'batal' })], sessions: [session('b', 40000, { status: 'terjadwal' })] }), 2026);
    expect(r.months).toEqual([]);
  });

  it('uang masuk menurut tanggal bayar, termasuk bulan tanpa order; baris order yang tidak dikenal diabaikan', () => {
    const r = buildRecap(input({
      sessions: [session('jul', 100000), session('hilang', 999)],
      payments: [
        { order_id: 'jul', amount: '60000.00', paid_at: '2026-07-03' },
        { order_id: 'jul', amount: 40000, paid_at: '2026-09-01' },
        { order_id: 'hilang', amount: 999, paid_at: '2026-07-04' },
      ],
    }), 2026);
    expect(r.months.map((m) => [m.month, m.revenue, m.received])).toEqual([
      ['2026-07', 100000, 60000], ['2026-08', 0, 0], ['2026-09', 0, 40000],
    ]);
    expect(r.total.received).toBe(100000);
  });

  it('rincian per kategori untuk setahun atau satu bulan', () => {
    const data = input({
      orders: [order('jul', '2026-07-02'), order('agu', '2026-08-05', { service_category: 'English' }), order('x', '2026-08-06', { service_category: null })],
      sessions: [session('jul', 10000), session('agu', 30000), session('x', 20000)],
    });
    expect(buildRecap(data, 2026).categories.map((c) => [c.category, c.revenue])).toEqual([
      ['English', 30000], ['Tanpa kategori', 20000], ['Bimbel', 10000],
    ]);
    const july = buildRecap(data, 2026, '2026-07').categories;
    expect(july).toEqual([{ category: 'Bimbel', orders: 1, revenue: 10000, tutor: 7000, share: 3000 }]);
  });

  it('hanya tahun yang dipilih', () => {
    const data = input({ orders: [order('jul', '2026-07-02'), order('next', '2027-01-02')], sessions: [session('jul', 1000), session('next', 5000)] });
    expect(buildRecap(data, 2027).total.revenue).toBe(5000);
    expect(recapYears(data)).toEqual([2027, 2026]);
  });
});

describe('recapCsv', () => {
  it('satu baris per bulan dan baris total', () => {
    const r = buildRecap(input({ sessions: [session('jul', '23833.33')] }), 2026);
    expect(recapCsv(r).split('\r\n')).toEqual([
      'Bulan;Order;Pendapatan;Hak tutor;Study Buddy;Uang masuk;Refund',
      'Juli 2026;1;23833,33;16683;7150,33;0;0',
      // order Agustus tanpa sesi tetap tampil dengan nilai nol
      'Agustus 2026;1;0;0;0;0;0',
      'Total;2;23833,33;16683;7150,33;0;0',
    ]);
  });
});
