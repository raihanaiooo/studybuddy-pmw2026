import { describe, expect, it } from 'vitest';
import { removalPatch, restorePatch, softDeleteMessage, splitDeleted } from './softDelete';

const now = '2026-11-29T10:00:00.000Z';

describe('removalPatch', () => {
  it('menandai calon pelanggan tanpa mengubah statusnya', () => {
    expect(removalPatch('manual_orders', now)).toEqual({ deleted_at: now });
  });
  it('ikut menyembunyikan konten dari landing page', () => {
    expect(removalPatch('testimonials', now)).toEqual({ deleted_at: now, is_published: false });
    expect(removalPatch('universities', now)).toEqual({ deleted_at: now, is_active: false });
  });
});

describe('restorePatch', () => {
  it('hanya mengangkat tanda hapus, konten tetap tersembunyi', () => {
    expect(restorePatch()).toEqual({ deleted_at: null });
  });
});

describe('splitDeleted', () => {
  it('memisahkan yang terhapus; tanpa kolom dianggap masih ada', () => {
    const rows = [{ id: 'a' }, { id: 'b', deleted_at: null }, { id: 'c', deleted_at: now }];
    const { active, deleted } = splitDeleted(rows);
    expect(active.map((r) => r.id)).toEqual(['a', 'b']);
    expect(deleted.map((r) => r.id)).toEqual(['c']);
  });
});

describe('softDeleteMessage', () => {
  it('menyebut SQL bila kolomnya belum ada', () => {
    expect(softDeleteMessage({ code: 'PGRST204', message: "Could not find the 'deleted_at' column" })).toContain('hapus-aman-1-apply.sql');
  });
  it('meneruskan pesan lain', () => {
    expect(softDeleteMessage({ message: 'jaringan putus' })).toContain('jaringan putus');
  });
});
