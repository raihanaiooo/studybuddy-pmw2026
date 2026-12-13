import { describe, expect, it } from 'vitest';
import { formatPhone, leadsCsv, ordersCsv, paymentsCsv, sessionsCsv } from './exports';

const lines = (csv: string) => csv.split('\r\n');

describe('formatPhone', () => {
  it('memberi spasi agar Excel tidak mengubah nomor menjadi angka', () => {
    expect(formatPhone('6281234567890')).toBe('62 812 3456 7890');
    expect(formatPhone('081234567890')).toBe('08 123 4567 890');
  });
  it('membiarkan isian lain apa adanya', () => {
    expect(formatPhone('0812-3456')).toBe('0812-3456');
    expect(formatPhone(null)).toBe('');
  });
});

describe('leadsCsv', () => {
  it('memuat data calon pelanggan beserta asal tes', () => {
    const csv = leadsCsv([
      { created_at: '2026-11-29T20:00:00Z', name: 'Buddy', whatsapp: '6281234567890', subject: 'Kimia', jenjang: 'SMA', status: 'follow_up', notes: null, package: { package_name: 'Paket A' } },
    ]);
    expect(lines(csv)[0]).toBe('Tanggal masuk;Nama;WhatsApp;Mapel;Jenjang;Status;Catatan;Hasil tes;Paket disarankan');
    // 20.00 UTC sudah tanggal berikutnya di WIB
    expect(lines(csv)[1]).toBe('2026-11-30;Buddy;62 812 3456 7890;Kimia;SMA;Follow Up;;;Paket A');
  });
});

describe('ordersCsv', () => {
  it('memuat order dengan ringkasan sesi dan pembayaran', () => {
    const csv = ordersCsv(
      [{ id: 'o1', form_no: 'FO063', ordered_at: '2026-11-02', buddy_name: 'Buddy', whatsapp: null, age: 16, grade: '11', school: 'SMA 1', service_category: 'Kelas', service_name: 'Paket', subject: 'Kimia', kind: 'paket', status: 'progress', sessions_total: 4, total_price: '150000.00', valid_until: null, notes: 'a;b' }],
      [{ order_id: 'o1', sessions_done: 1, revenue_total: '150000.00', paid_total: '50000.00', payment_status: 'sebagian' }]
    );
    expect(lines(csv)[1]).toBe('FO063;2026-11-02;Buddy;;16;11;SMA 1;Kelas;Paket;Kimia;paket;Berjalan;4;1;150000;150000;50000;Sebagian;;"a;b"');
  });
});

describe('sessionsCsv', () => {
  it('memuat sesi, termasuk sesi hangus', () => {
    const base = { session_date: '2026-11-03', date_note: null, start_time: '19:00:00', tz: 'WIB', sessions_count: 2, rate: '25000.00', amount: '50000.00', tutor_pct: '70.00', status: 'selesai', meet_link: null, order: { form_no: 'FO063', buddy_name: 'Buddy', service_name: 'Paket', subject: 'Kimia' } };
    const csv = sessionsCsv([
      { ...base, recipient: 'tutor', tutor_name: 'Tutor' },
      { ...base, recipient: 'kas', tutor_name: null, session_date: null, date_note: 'minggu 2', start_time: null, tz: null, tutor_pct: '0.00' },
    ]);
    expect(lines(csv)[1]).toBe('FO063;Buddy;Paket;Kimia;2026-11-03;;19:00;WIB;Tutor;2;25000;50000;70;Selesai;');
    expect(lines(csv)[2]).toBe('FO063;Buddy;Paket;Kimia;;minggu 2;;;Sesi hangus (kas);2;25000;50000;0;Selesai;');
  });
});

describe('paymentsCsv', () => {
  it('mengurutkan pembayaran dari yang terlama', () => {
    const pay = (paid_at: string) => ({ id: paid_at, order_id: 'o1', amount: 50000, paid_at, method: 'transfer', note: null, form_no: 'FO063', buddy_name: 'Buddy' });
    const csv = paymentsCsv([pay('2026-11-05'), pay('2026-11-01')]);
    expect(lines(csv)).toEqual([
      'Tanggal;Nomor FO;Buddy;Cara bayar;Nominal;Catatan',
      '2026-11-01;FO063;Buddy;transfer;50000;',
      '2026-11-05;FO063;Buddy;transfer;50000;',
    ]);
  });
});
