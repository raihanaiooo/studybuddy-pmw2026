import { describe, expect, it } from 'vitest';
import {
  allocatedSessions, applyPackage, emptyOrderForm, emptySessionForm, orderFormFromLead, orderFormFromOrder, orderSaveMessage, orderUpdateValue, categoryChoices, joinSubjects, splitSubjects,
  parseMeetLinks, parseRupiah, reschedulePatch, unpaidWarning, validateMoney, validateOrderForm, validateSessionForm,
} from './orderInput';

const filled = () => ({ ...emptyOrderForm('2026-11-26'), buddy_name: ' Budi ', service_name: 'Kelas Tutor', sessions_total: '16', total_price: '381.333' });

describe('parseRupiah', () => {
  it('membaca penulisan Indonesia', () => {
    expect(parseRupiah('150000')).toBe(150000);
    expect(parseRupiah('Rp 150.000')).toBe(150000);
    expect(parseRupiah('95.333,33')).toBe(95333.33);
  });
  it('menolak isian yang bukan angka', () => {
    for (const bad of ['', 'abc', '-5', '1,2,3', '45x14', '1.5']) expect(parseRupiah(bad)).toBeNull();
  });
});

describe('validateOrderForm', () => {
  it('membersihkan isian dan menghitung harga per sesi dua desimal', () => {
    const { errors, value } = validateOrderForm(filled(), 0);
    expect(errors).toEqual({});
    expect(value).toMatchObject({ buddy_name: 'Budi', sessions_total: 16, total_price: 381333, price_per_session: 23833.31, age: null, school: null, ordered_at: '2026-11-26' });
  });
  it('tidak mengirim nomor FO, masa berlaku, dan kuota kosong agar diisi database', () => {
    const { value } = validateOrderForm(filled(), 0);
    expect(value).not.toHaveProperty('form_no');
    expect(value).not.toHaveProperty('valid_until');
    expect(value).not.toHaveProperty('reschedule_quota');
  });
  it('menandai isian wajib', () => {
    const { errors } = validateOrderForm(emptyOrderForm('2026-11-26'), 0);
    expect(Object.keys(errors).sort()).toEqual(['buddy_name', 'service_name', 'total_price']);
  });
  it('menolak jumlah sesi lebih kecil dari sesi yang sudah dibagikan', () => {
    expect(validateOrderForm({ ...filled(), sessions_total: '2' }, 3).errors.sessions_total).toContain('3');
  });
  it('memeriksa nomor FO, WhatsApp, umur, dan kuota', () => {
    const { errors } = validateOrderForm({ ...filled(), form_no: '63', whatsapp: '12', age: 'x', reschedule_quota: '-1' }, 0);
    expect(Object.keys(errors).sort()).toEqual(['age', 'form_no', 'reschedule_quota', 'whatsapp']);
    expect(validateOrderForm({ ...filled(), form_no: 'fo063', whatsapp: '0812 3456 7890' }, 0).value).toMatchObject({ form_no: 'FO063', whatsapp: '6281234567890' });
  });
});

describe('isian awal', () => {
  it('mengambil data dari calon pelanggan', () => {
    const f = orderFormFromLead({ id: 'l1', name: 'Sinta', whatsapp: '0812', subject: 'Fisika', jenjang: 'SMA', notes: 'sore', package_id: null }, '2026-11-26');
    expect(f).toMatchObject({ buddy_name: 'Sinta', whatsapp: '0812', subject: 'Fisika', grade: 'SMA', notes: 'sore', ordered_at: '2026-11-26' });
  });
  it('mengisi layanan, sesi, dan harga dari paket', () => {
    const f = applyPackage(filled(), { id: 'p1', package_name: 'Bulanan', category: 'Kelas Tutor', kind: 'paket', session_count: 8, price: 200000 });
    expect(f).toMatchObject({ package_id: 'p1', service_name: 'Bulanan', service_category: 'Kelas Tutor', kind: 'paket', sessions_total: '8', total_price: '200000' });
  });
});

describe('validateSessionForm', () => {
  const base = () => ({ ...emptySessionForm(), tutor_id: 't1', session_date: '2026-12-01', start_time: '19:00' });
  it('menerima sesi tutor yang muat di sisa sesi', () => {
    const { errors, value } = validateSessionForm(base(), 2);
    expect(errors).toEqual({});
    expect(value).toMatchObject({ recipient: 'tutor', tutor_id: 't1', sessions_count: 1, status: 'terjadwal', start_time: '19:00', tz: 'WIB', meet_link: null, duration_minutes: null });
  });
  it('mewajibkan tutor, kecuali sesi hangus', () => {
    expect(validateSessionForm({ ...base(), tutor_id: '' }, 2).errors.tutor_id).toBeTruthy();
    const kas = validateSessionForm({ ...base(), recipient: 'kas' }, 2);
    expect(kas.errors).toEqual({});
    expect(kas.value.tutor_id).toBeNull();
  });
  it('menolak melebihi sisa sesi kecuali sesinya batal', () => {
    expect(validateSessionForm({ ...base(), sessions_count: '3' }, 2).errors.sessions_count).toContain('2');
    expect(validateSessionForm({ ...base(), sessions_count: '3', status: 'batal' }, 2).errors).toEqual({});
  });
  it('memeriksa link dan durasi', () => {
    const { errors } = validateSessionForm({ ...base(), meet_link: 'meet saya', duration_minutes: '0' }, 2);
    expect(Object.keys(errors).sort()).toEqual(['duration_minutes', 'meet_link']);
  });
});

describe('allocatedSessions', () => {
  const list = [
    { id: 'a', sessions_count: 2, status: 'selesai' }, { id: 'b', sessions_count: 3, status: 'terjadwal' }, { id: 'c', sessions_count: 4, status: 'batal' },
  ];
  it('menghitung sesi yang tidak batal, bisa mengecualikan yang sedang diubah', () => {
    expect(allocatedSessions(list)).toBe(5);
    expect(allocatedSessions(list, 'b')).toBe(2);
  });
});

describe('reschedulePatch', () => {
  const lama = { session_date: '2026-12-01', start_time: '19:00:00', reschedule_count: 1 };
  it('menambah hitungan bila jadwal yang sudah ada diubah', () => {
    expect(reschedulePatch(lama, { session_date: '2026-12-03', start_time: '19:00' })).toEqual({ reschedule_count: 2 });
    expect(reschedulePatch(lama, { session_date: '2026-12-01', start_time: '20:00' })).toEqual({ reschedule_count: 2 });
  });
  it('tidak menghitung bila sama atau jadwal baru pertama kali diisi', () => {
    expect(reschedulePatch(lama, { session_date: '2026-12-01', start_time: '19:00' })).toEqual({});
    expect(reschedulePatch({ session_date: null, start_time: null, reschedule_count: 0 }, { session_date: '2026-12-01', start_time: '19:00' })).toEqual({});
  });
});

describe('unpaidWarning', () => {
  it('muncul hanya bila ada sesi terjadwal dan belum lunas', () => {
    expect(unpaidWarning('belum', true)).toContain('belum bayar');
    expect(unpaidWarning('sebagian', true)).toContain('belum lunas');
    expect(unpaidWarning('lunas', true)).toBeNull();
    expect(unpaidWarning('belum', false)).toBeNull();
  });
});

describe('parseMeetLinks', () => {
  it('memisahkan per baris, membuang kosong dan ganda, menambah https', () => {
    expect(parseMeetLinks('meet.google.com/abc\n\n https://meet.google.com/abc \nhttps://meet.google.com/def')).toEqual({ links: ['https://meet.google.com/abc', 'https://meet.google.com/def'], invalid: [] });
  });
  it('melaporkan yang bukan link', () => {
    expect(parseMeetLinks('link saya').invalid).toEqual(['link saya']);
  });
});

describe('validateMoney', () => {
  it('mewajibkan angka lebih dari nol', () => {
    expect(validateMoney('50.000')).toEqual({ amount: 50000 });
    expect(validateMoney('0').error).toBeTruthy();
    expect(validateMoney('x').error).toBeTruthy();
  });
});

describe('orderSaveMessage', () => {
  it('menerjemahkan galat database', () => {
    expect(orderSaveMessage({ code: '23505', message: 'duplicate key value violates unique constraint "orders_form_no_key"' })).toContain('Nomor FO');
    expect(orderSaveMessage({ message: 'payroll_terkunci' })).toContain('gaji');
    expect(orderSaveMessage({ code: 'PGRST204', message: "Could not find the 'meet_link' column" })).toContain('input-order-1-apply.sql');
    expect(orderSaveMessage({ message: 'lain' })).toBe('lain');
  });
});

describe('mengubah order', () => {
  const order = {
    form_no: 'FO022', lead_id: null, package_id: null, buddy_name: 'Dina', age: 16, grade: '10', school: null, whatsapp: null,
    service_category: 'Kelas', service_name: 'Bundling', subject: null, kind: 'paket' as const, sessions_total: 16, total_price: '381333.00',
    price_per_session: '95333.33', reschedule_quota: 2, ordered_at: '2026-08-01', valid_until: '2026-09-01', notes: null,
  };
  it('mengisi form dari data order', () => {
    expect(orderFormFromOrder(order)).toMatchObject({ form_no: 'FO022', age: '16', school: '', sessions_total: '16', total_price: '381333', reschedule_quota: '2', valid_until: '2026-09-01' });
  });
  it('tidak menyentuh harga bila total dan jumlah sesi tidak diubah', () => {
    const { value } = validateOrderForm({ ...orderFormFromOrder(order), notes: 'baru' }, 0);
    const update = orderUpdateValue(value, order);
    expect(update).not.toHaveProperty('price_per_session');
    expect(update).not.toHaveProperty('total_price');
    expect(update.notes).toBe('baru');
  });
  it('mengirim harga baru bila total diubah', () => {
    const { value } = validateOrderForm({ ...orderFormFromOrder(order), total_price: '320000' }, 0);
    expect(orderUpdateValue(value, order)).toMatchObject({ total_price: 320000, price_per_session: 20000 });
  });
  it('mengosongkan masa berlaku bila dihapus', () => {
    const { value } = validateOrderForm({ ...orderFormFromOrder(order), valid_until: '' }, 0);
    expect(orderUpdateValue(value, order).valid_until).toBeNull();
  });
});

describe('pilihan kategori dan mapel', () => {
  it('menawarkan kategori dari rekap dan mempertahankan nilai lama', () => {
    expect(categoryChoices('')).toContain('Exam Preparation SMA');
    expect(categoryChoices('Bimbel Bundling SD')).toContain('Bimbel Bundling SD');
    expect(categoryChoices('Language Class').filter((c) => c === 'Language Class')).toHaveLength(1);
  });
  it('memisahkan mapel pilihan dari isian lain', () => {
    expect(splitSubjects('Fisika, Matematika, Fisika Terapan')).toEqual({ chosen: ['Fisika', 'Matematika'], other: 'Fisika Terapan' });
    expect(splitSubjects('matematika')).toEqual({ chosen: ['Matematika'], other: '' });
    expect(splitSubjects('Matematika & Fisika')).toEqual({ chosen: [], other: 'Matematika & Fisika' });
    expect(splitSubjects('')).toEqual({ chosen: [], other: '' });
  });
  it('menggabungkannya kembali', () => {
    expect(joinSubjects(['Fisika', 'Kimia'], 'Statistika')).toBe('Fisika, Kimia, Statistika');
    expect(joinSubjects([], '')).toBe('');
  });
});
