import { describe, expect, it } from 'vitest';
import { monthOptions, outstandingBills, paymentsInMonth, reminderUrl, searchRows, sumAmount, type BillOrder, type PaymentRow } from './payments';

const order = (over: Partial<BillOrder> = {}): BillOrder => ({
  id: 'o1', form_no: 'FO063', buddy_name: 'Budi', whatsapp: '081234567890', service_name: 'Kelas Tutor',
  status: 'progress', total_price: 150000, ordered_at: '2026-11-01', ...over,
});
const pay = (over: Partial<PaymentRow> = {}): PaymentRow => ({
  id: 'p1', order_id: 'o1', amount: 50000, paid_at: '2026-11-02', method: 'transfer', note: null,
  form_no: 'FO063', buddy_name: 'Budi', ...over,
});

describe('outstandingBills', () => {
  it('menagih harga order ditambah extend dikurangi pembayaran', () => {
    const [bill] = outstandingBills([order()], [{ order_id: 'o1', amount: 25000 }], [pay()]);
    expect(bill).toMatchObject({ billed: 175000, paid: 50000, remaining: 125000 });
  });
  it('tidak memuat yang lunas, lebih bayar, atau batal', () => {
    const orders = [order(), order({ id: 'o2' }), order({ id: 'o3', status: 'batal' })];
    const payments = [pay({ amount: 150000 }), pay({ id: 'p2', order_id: 'o2', amount: 200000 })];
    expect(outstandingBills(orders, [], payments)).toEqual([]);
  });
  it('tetap menagih order selesai yang belum lunas, yang terlama di atas', () => {
    const orders = [order({ id: 'baru', ordered_at: '2026-11-20' }), order({ id: 'lama', ordered_at: '2026-09-01', status: 'done' })];
    expect(outstandingBills(orders, [], []).map((b) => b.id)).toEqual(['lama', 'baru']);
  });
  it('menghitung pecahan rupiah tanpa sisa semu', () => {
    const payments = [pay({ amount: 95333.33 }), pay({ id: 'p2', amount: 95333.33 }), pay({ id: 'p3', amount: 95333.34 })];
    expect(outstandingBills([order({ total_price: 286000 })], [], payments)).toEqual([]);
  });
});

describe('riwayat pembayaran', () => {
  const rows = [pay({ id: 'a', paid_at: '2026-10-30' }), pay({ id: 'b', paid_at: '2026-11-05' }), pay({ id: 'c', paid_at: '2026-11-20' })];
  it('menyaring per bulan, terbaru di atas', () => {
    expect(paymentsInMonth(rows, '2026-11').map((r) => r.id)).toEqual(['c', 'b']);
    expect(paymentsInMonth(rows, 'all').map((r) => r.id)).toEqual(['c', 'b', 'a']);
  });
  it('menawarkan bulan yang ada, terbaru di atas', () => {
    expect(monthOptions(rows)).toEqual(['2026-11', '2026-10']);
  });
  it('menjumlahkan nominal', () => {
    expect(sumAmount(rows.map((r) => r.amount))).toBe(150000);
  });
});

describe('searchRows', () => {
  it('mencari nama buddy atau nomor FO tanpa membedakan huruf besar', () => {
    const rows = [pay(), pay({ id: 'x', buddy_name: 'Sari', form_no: 'FO070' })];
    expect(searchRows(rows, 'sari').map((r) => r.id)).toEqual(['x']);
    expect(searchRows(rows, 'fo063').map((r) => r.id)).toEqual(['p1']);
    expect(searchRows(rows, '  ')).toHaveLength(2);
  });
});

describe('reminderUrl', () => {
  it('membuat tautan WA ke buddy dengan nomor FO dan sisa tagihan', () => {
    const [bill] = outstandingBills([order()], [], []);
    const url = reminderUrl(bill)!;
    expect(url.startsWith('https://wa.me/6281234567890?text=')).toBe(true);
    const text = decodeURIComponent(url.split('text=')[1]);
    expect(text).toContain('Budi');
    expect(text).toContain('FO063');
    expect(text).toContain('Rp150.000');
  });
  it('memakai template dari Pengaturan', () => {
    const [bill] = outstandingBills([order()], [], []);
    expect(decodeURIComponent(reminderUrl(bill, '{fo}: {sisa}')!.split('text=')[1])).toBe('FO063: Rp150.000');
  });
  it('kosong bila nomor WA tidak ada atau tidak benar', () => {
    for (const whatsapp of [null, '', '-']) expect(reminderUrl(outstandingBills([order({ whatsapp })], [], [])[0])).toBeNull();
  });
});
