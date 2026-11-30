import { describe, expect, it } from 'vitest';
import { DEFAULT_TEMPLATES, classInfoLink, fillTemplate, mergeTemplates, validateTemplate } from './waTemplates';

const session = {
  session_date: '2026-12-01', start_time: '19:00:00', tz: 'WIB', date_note: null, tutor_name: 'Tutor A', meet_link: 'https://meet.google.com/abc',
  order: { form_no: 'FO063', buddy_name: 'Budi', service_name: 'Paket', subject: 'Kimia', whatsapp: '0812-3456-7890' },
};
const textOf = (url: string) => decodeURIComponent(url.split('text=')[1]);

describe('fillTemplate', () => {
  it('mengisi semua penanda, yang tidak dikenal dibiarkan', () => {
    expect(fillTemplate('Halo {buddy}, {buddy}! {lain}', { buddy: 'Budi' })).toBe('Halo Budi, Budi! {lain}');
  });
});

describe('mergeTemplates', () => {
  it('memakai teks bawaan untuk yang kosong atau bukan teks', () => {
    expect(mergeTemplates({ tagihan: 'Bayar ya {buddy}', info_kelas: '  ' })).toEqual({ tagihan: 'Bayar ya {buddy}', info_kelas: DEFAULT_TEMPLATES.info_kelas });
    expect(mergeTemplates(null)).toEqual(DEFAULT_TEMPLATES);
    expect(mergeTemplates({ tagihan: 5 })).toEqual(DEFAULT_TEMPLATES);
  });
});

describe('validateTemplate', () => {
  it('menerima teks bawaan', () => {
    expect(validateTemplate('tagihan', DEFAULT_TEMPLATES.tagihan)).toBeNull();
    expect(validateTemplate('info_kelas', DEFAULT_TEMPLATES.info_kelas)).toBeNull();
  });
  it('menolak kosong, terlalu panjang, dan penanda yang salah', () => {
    expect(validateTemplate('tagihan', '  ')).toBeTruthy();
    expect(validateTemplate('tagihan', 'a'.repeat(1001))).toBeTruthy();
    expect(validateTemplate('tagihan', 'Halo {nama}, {link}')).toContain('{nama}, {link}');
  });
});

describe('classInfoLink', () => {
  it('membuat tautan WA ke buddy berisi jadwal, tutor, dan link GMeet', () => {
    const r = classInfoLink(session, DEFAULT_TEMPLATES.info_kelas);
    expect(r.url?.startsWith('https://wa.me/6281234567890?text=')).toBe(true);
    const text = textOf(r.url!);
    expect(text).toContain('Budi');
    expect(text).toContain('Selasa, 1 Desember 2026 pukul 19:00 WIB');
    expect(text).toContain('Tutor A');
    expect(text).toContain('https://meet.google.com/abc');
  });
  it('memakai catatan tanggal bila sesi belum bertanggal', () => {
    const r = classInfoLink({ ...session, session_date: null, start_time: null, date_note: 'minggu kedua' }, '{jadwal} {mapel} {fo}');
    expect(textOf(r.url!)).toBe('minggu kedua Kimia FO063');
  });
  it('menjelaskan kenapa belum bisa dikirim', () => {
    expect(classInfoLink({ ...session, order: { ...session.order, whatsapp: null } }, DEFAULT_TEMPLATES.info_kelas)).toEqual({ problem: 'Tanpa nomor WA' });
    expect(classInfoLink({ ...session, meet_link: null }, DEFAULT_TEMPLATES.info_kelas)).toEqual({ problem: 'Isi link GMeet dulu' });
    expect(classInfoLink({ ...session, meet_link: null }, 'Jadwal: {jadwal}').url).toBeTruthy();
  });
});
