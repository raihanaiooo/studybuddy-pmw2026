import { describe, expect, it } from 'vitest';
import { decideInvite } from './rules';

const tutor = { user_id: null, verification_status: 'verified', account_status: 'active' };
const email = 'rina@x.id';
const account = (role: string, linkedTutorId: string | null = null) => ({ id: 'u1', role, linkedTutorId });
const error = (r: ReturnType<typeof decideInvite>) => ('error' in r ? r.error : null);

describe('decideInvite', () => {
  it('akun baru bila email belum dipakai', () => {
    expect(decideInvite({ tutor, email, existing: null })).toEqual({ action: 'create' });
  });
  it('tautan ulang bila tutor sudah punya akun tutor', () => {
    expect(decideInvite({ tutor: { ...tutor, user_id: 'u1' }, email: null, existing: account('tutor', 't1') })).toEqual({ action: 'reset', userId: 'u1' });
  });
  it('tidak pernah membuat tautan password untuk akun admin atau buddy', () => {
    for (const role of ['admin', 'buddy']) {
      expect(error(decideInvite({ tutor, email, existing: account(role) }))).toBeTruthy();
      expect(error(decideInvite({ tutor: { ...tutor, user_id: 'u1' }, email, existing: account(role) }))).toBeTruthy();
    }
  });
  it('menolak akun lama yang belum terhubung atau milik tutor lain', () => {
    expect(error(decideInvite({ tutor, email, existing: account('tutor') }))).toMatch(/sudah dipakai/);
    expect(error(decideInvite({ tutor, email, existing: account('tutor', 't2') }))).toMatch(/sudah dipakai/);
  });
  it('menolak tutor yang tidak ada, belum diverifikasi, nonaktif, atau tanpa email', () => {
    expect(error(decideInvite({ tutor: null, email, existing: null }))).toBeTruthy();
    expect(error(decideInvite({ tutor: { ...tutor, verification_status: 'pending' }, email, existing: null }))).toMatch(/verifikasi/i);
    expect(error(decideInvite({ tutor: { ...tutor, account_status: 'inactive' }, email, existing: null }))).toMatch(/aktif/i);
    expect(error(decideInvite({ tutor, email: null, existing: null }))).toBe('Isi email tutor dulu.');
  });
  it('akun tutor yang hilang tidak dibuat ulang diam-diam', () => {
    expect(error(decideInvite({ tutor: { ...tutor, user_id: 'u1' }, email, existing: null }))).toBeTruthy();
  });
});
