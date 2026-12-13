import { describe, expect, it } from 'vitest';
import { acceptErrorMessage, documentLocation, validateTutorPrice } from './acceptApplicant';

describe('validateTutorPrice', () => {
  it('menerima angka rupiah', () => {
    expect(validateTutorPrice('75.000')).toEqual({ price: 75000 });
  });
  it('menolak kosong, nol, dan bukan angka', () => {
    for (const t of ['', '0', 'gratis']) expect(validateTutorPrice(t).error).toBeTruthy();
  });
});

describe('acceptErrorMessage', () => {
  it('menerjemahkan kode dari database', () => {
    expect(acceptErrorMessage({ message: 'pelamar_tidak_valid' })).toContain('sudah diproses');
    expect(acceptErrorMessage({ message: 'bukan_admin' })).toContain('admin');
    expect(acceptErrorMessage({ message: 'harga_tidak_valid' })).toContain('Harga');
  });
  it('menyebut SQL bila fungsinya belum ada', () => {
    expect(acceptErrorMessage({ code: 'PGRST202', message: 'Could not find the function' })).toContain('operasional-1-apply.sql');
  });
  it('meneruskan pesan lain', () => {
    expect(acceptErrorMessage({ message: 'jaringan putus' })).toContain('jaringan putus');
  });
});

describe('documentLocation', () => {
  it('memakai bucket pelamar untuk dokumen dari pendaftaran', () => {
    expect(documentLocation('abc/transkrip.pdf', 'tutor-applications')).toEqual({ bucket: 'tutor-applications', path: 'abc/transkrip.pdf' });
  });
  it('bawaannya documents dan memangkas URL lengkap', () => {
    expect(documentLocation('https://x.supabase.co/storage/v1/object/public/documents/t1/ktm.jpg', null)).toEqual({ bucket: 'documents', path: 't1/ktm.jpg' });
    expect(documentLocation('t1/ktm.jpg')).toEqual({ bucket: 'documents', path: 't1/ktm.jpg' });
  });
});
