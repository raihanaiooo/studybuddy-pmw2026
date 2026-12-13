import { describe, expect, it } from 'vitest';
import { DEFAULT_BUSINESS, displayWa, mergeBusiness, validateBusiness } from './business';

describe('mergeBusiness', () => {
  it('memakai bawaan bila belum diisi', () => {
    for (const stored of [null, {}, 'rusak', { email: '  ', admin_wa: 5 }]) expect(mergeBusiness(stored)).toEqual(DEFAULT_BUSINESS);
  });
  it('memakai isian tersimpan', () => {
    expect(mergeBusiness({ email: 'a@b.id', hours: 'Setiap hari' })).toEqual({ ...DEFAULT_BUSINESS, email: 'a@b.id', hours: 'Setiap hari' });
  });
  it('nomor WA tersimpan yang salah diganti bawaan', () => {
    expect(mergeBusiness({ admin_wa: '123' }).admin_wa).toBe(DEFAULT_BUSINESS.admin_wa);
  });
});

describe('validateBusiness', () => {
  it('menormalkan nomor WA dan merapikan spasi', () => {
    const r = validateBusiness({ ...DEFAULT_BUSINESS, admin_wa: '0812-3456-7890', email: ' a@b.id ' });
    expect(r.value).toMatchObject({ admin_wa: '6281234567890', email: 'a@b.id' });
  });
  it('menolak isian salah', () => {
    expect(validateBusiness({ ...DEFAULT_BUSINESS, admin_wa: '123' }).errors?.admin_wa).toBeTruthy();
    expect(validateBusiness({ ...DEFAULT_BUSINESS, email: 'bukan' }).errors?.email).toBeTruthy();
    expect(validateBusiness({ ...DEFAULT_BUSINESS, slip_signer: ' ' }).errors?.slip_signer).toBeTruthy();
    expect(validateBusiness({ ...DEFAULT_BUSINESS, slip_note: 'x'.repeat(501) }).errors?.slip_note).toBeTruthy();
  });
  it('rekening boleh kosong', () => {
    expect(validateBusiness({ ...DEFAULT_BUSINESS, rekening: '' }).errors).toBeUndefined();
  });
});

describe('displayWa', () => {
  it('menampilkan bentuk lokal', () => expect(displayWa('628999303251')).toBe('0899-9303-251'));
});
