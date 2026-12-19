import { describe, expect, it } from 'vitest';
import { actionLabel, changedFields, dayRange, rowTitle, tableLabel } from './auditLog';

describe('changedFields', () => {
  it('hanya kolom yang berubah, tanpa cap waktu', () => {
    expect(changedFields({ notes: null, total: 5, updated_at: 'a' }, { notes: 'baru', total: 5, updated_at: 'b' })).toEqual([
      { field: 'notes', before: '-', after: 'baru' },
    ]);
  });
  it('tambah: tidak ada daftar perubahan', () => expect(changedFields(null, { a: 1 })).toEqual([]));
  it('daftar, objek, dan boolean dibaca', () => {
    expect(changedFields({ s: [], f: false, v: {} }, { s: ['mtk', 'fis'], f: true, v: { a: 1 } })).toEqual([
      { field: 's', before: '-', after: 'mtk, fis' },
      { field: 'f', before: 'tidak', after: 'ya' },
      { field: 'v', before: '{}', after: '{"a":1}' },
    ]);
  });
});

describe('label', () => {
  it('nama tabel dan aksi berbahasa Indonesia', () => {
    expect(tableLabel('order_sessions')).toBe('Sesi');
    expect(tableLabel('tabel_lain')).toBe('tabel_lain');
    expect(actionLabel('delete')).toBe('Hapus');
  });
  it('judul baris diambil dari isi yang mudah dikenali', () => {
    expect(rowTitle({ table_name: 'orders', row_id: 'x', old_row: null, new_row: { form_no: 'FO063', buddy_name: 'Budi' } })).toBe('FO063 · Budi');
    expect(rowTitle({ table_name: 'app_settings', row_id: 'tutor_pct', old_row: null, new_row: { key: 'tutor_pct' } })).toBe('tutor_pct');
    expect(rowTitle({ table_name: 'order_sessions', row_id: 'abcdef1234', old_row: { id: 'abcdef1234' }, new_row: null })).toBe('#abcdef12');
  });
});

describe('dayRange', () => {
  it('tanggal WIB menjadi batas waktu', () => {
    expect(dayRange('2026-12-01', '2026-12-02')).toEqual({ from: '2026-12-01T00:00:00+07:00', to: '2026-12-02T23:59:59.999+07:00' });
    expect(dayRange('', '')).toEqual({ from: null, to: null });
  });
});
