import { describe, expect, it } from 'vitest';
import { buildDashboard, type DashboardInput } from './dashboard';

const today = '2026-11-29';

const order = (over: Partial<DashboardInput['orders'][number]> = {}) => ({
  id: 'o1', form_no: 'FO063', buddy_name: 'Budi', status: 'progress' as const,
  sessions_total: 4, sessions_done: 1, valid_until: '2026-12-31', ...over,
});
const session = (over: Partial<DashboardInput['sessions'][number]> = {}) => ({
  id: 's1', session_date: today, start_time: '19:00', status: 'terjadwal' as const, recipient: 'tutor' as const, tutor_name: 'Tutor',
  order: { form_no: 'FO063', buddy_name: 'Budi', service_name: 'Kelas', subject: null, status: 'progress' }, ...over,
});
const input = (over: Partial<DashboardInput> = {}): DashboardInput => ({
  orders: [], money: { orders: [], extends_: [], payments: [] }, sessions: [], leads: [], newApplicants: 0, ...over,
});

describe('buildDashboard', () => {
  it('menghitung order berjalan dan meneruskan jumlah pelamar', () => {
    const d = buildDashboard(input({ orders: [order(), order({ id: 'o2', status: 'done' }), order({ id: 'o3', status: 'batal' })], newApplicants: 2 }), today);
    expect(d).toMatchObject({ activeOrders: 1, newApplicants: 2 });
  });

  it('menjumlahkan sisa tagihan dan uang masuk bulan ini', () => {
    const bill = { id: 'o1', form_no: 'FO063', buddy_name: 'Budi', whatsapp: null, service_name: 'Kelas', status: 'progress' as const, total_price: 150000, ordered_at: '2026-11-01' };
    const pay = (id: string, amount: number, paid_at: string) => ({ id, order_id: 'o1', amount, paid_at, method: 'transfer', note: null, form_no: 'FO063', buddy_name: 'Budi' });
    const d = buildDashboard(input({ money: { orders: [bill], extends_: [], payments: [pay('a', 20000, '2026-10-30'), pay('b', 30000, '2026-11-02')] } }), today);
    expect(d).toMatchObject({ outstanding: 100000, receivedThisMonth: 30000 });
  });

  it('menghitung sesi lewat yang belum ditandai', () => {
    const d = buildDashboard(input({ sessions: [
      session({ id: 'lewat', session_date: '2026-11-28' }),
      session({ id: 'sudah', session_date: '2026-11-28', status: 'selesai' }),
      session({ id: 'hangus', session_date: '2026-11-28', recipient: 'kas' }),
    ] }), today);
    expect(d.overdueSessions).toBe(1);
  });

  it('menampilkan sesi terjadwal hari ini sampai tujuh hari ke depan, berurutan', () => {
    const d = buildDashboard(input({ sessions: [
      session({ id: 'h7', session_date: '2026-12-06' }),
      session({ id: 'malam', start_time: '20:00' }),
      session({ id: 'pagi', start_time: '08:00' }),
      session({ id: 'h8', session_date: '2026-12-07' }),
      session({ id: 'kemarin', session_date: '2026-11-28' }),
      session({ id: 'batal', status: 'batal' }),
      session({ id: 'tanpa', session_date: null }),
    ] }), today);
    expect(d.upcoming.map((s) => s.id)).toEqual(['pagi', 'malam', 'h7']);
  });

  it('menghitung calon pelanggan pending yang belum dihapus', () => {
    const d = buildDashboard(input({ leads: [
      { status: 'pending' }, { status: 'pending', deleted_at: '2026-11-29T00:00:00Z' }, { status: 'follow_up' }, { status: 'done' },
    ] }), today);
    expect(d.waitingLeads).toBe(1);
  });

  it('mendaftar order berjalan yang hangus atau hangus dalam tujuh hari, yang paling dulu di atas', () => {
    const d = buildDashboard(input({ orders: [
      order({ id: 'tujuh', valid_until: '2026-12-06' }),
      order({ id: 'lewat', valid_until: '2026-11-20' }),
      order({ id: 'jauh', valid_until: '2026-12-07' }),
      order({ id: 'habis', valid_until: '2026-12-01', sessions_done: 4 }),
      order({ id: 'selesai', valid_until: '2026-12-01', status: 'done' }),
      order({ id: 'tanpa', valid_until: null }),
    ] }), today);
    expect(d.expiring.map((o) => [o.id, o.sessionsLeft, o.expired])).toEqual([['lewat', 3, true], ['tujuh', 3, false]]);
  });
});
