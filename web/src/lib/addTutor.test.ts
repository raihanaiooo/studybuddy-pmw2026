import { describe, expect, it } from 'vitest';
import { addTutorErrorMessage, duplicateWarning, validateNewTutor, type NewTutorForm } from './addTutor';

const ok: NewTutorForm = {
  name: ' Dewi Lestari ',
  price: '75.000',
  whatsapp: '0812 3456 7890',
  email: '',
  university: '',
  gpa: '',
  payout: '',
  bio: '',
  subjects: ['mtk'],
  jenjang: ['sma'],
  outsourced: false,
};

describe('validateNewTutor', () => {
  it('menyiapkan data bersih untuk disimpan', () => {
    expect(validateNewTutor(ok)).toEqual({
      errors: {},
      value: {
        full_name: 'Dewi Lestari', price_per_hour: 75000, whatsapp: '6281234567890', email: null, university: null,
        gpa: null, payout_account: null, bio: null, subjects: ['mtk'], jenjang_diajar: ['sma'], is_outsourced: false,
      },
    });
  });
  it('nama, harga, dan WhatsApp wajib', () => {
    const { errors, value } = validateNewTutor({ ...ok, name: '', price: '', whatsapp: ' ' });
    expect(Object.keys(errors).sort()).toEqual(['name', 'price', 'whatsapp']);
    expect(value).toBeUndefined();
  });
  it('memakai aturan Edit Tutor untuk isian lain', () => {
    expect(Object.keys(validateNewTutor({ ...ok, gpa: '5', email: 'salah' }).errors).sort()).toEqual(['email', 'gpa']);
    expect(validateNewTutor({ ...ok, price: '0' }).errors.price).toBeTruthy();
  });
});

describe('duplicateWarning', () => {
  const tutors = [
    { full_name: 'Dewi  lestari', whatsapp: null },
    { full_name: 'Andi', whatsapp: '0812-3456-7890' },
    { full_name: 'Citra', whatsapp: '6289999999999' },
  ];
  it('menemukan nama sama (huruf besar dan spasi diabaikan) dan nomor WhatsApp sama', () => {
    const text = duplicateWarning(tutors, 'Dewi Lestari', '6281234567890');
    expect(text).toContain('Nama yang sama: Dewi  lestari');
    expect(text).toContain('Nomor WhatsApp yang sama: Andi');
    expect(text).not.toContain('Citra');
  });
  it('kosong bila tidak ada yang sama', () => {
    expect(duplicateWarning(tutors, 'Eka', '6281111111111')).toBeNull();
  });
});

describe('addTutorErrorMessage', () => {
  it('menjelaskan database yang belum diperbarui', () => {
    expect(addTutorErrorMessage({ code: 'PGRST202', message: 'Could not find the function' })).toContain('tambah-tutor-1-apply.sql');
  });
  it('menerjemahkan kode dari database', () => {
    expect(addTutorErrorMessage({ message: 'bukan_admin' })).toContain('admin');
    expect(addTutorErrorMessage({ message: 'harga_tidak_valid' })).toContain('Harga');
    expect(addTutorErrorMessage({ message: 'whatsapp_tidak_valid' })).toContain('WhatsApp');
    expect(addTutorErrorMessage({ message: 'nama_tidak_valid' })).toContain('Nama');
  });
  it('meneruskan pesan lain', () => {
    expect(addTutorErrorMessage({ message: 'jaringan putus' })).toContain('jaringan putus');
  });
});
