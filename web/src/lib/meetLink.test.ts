import { describe, expect, it } from 'vitest';
import { suggestMeetLink, type LinkedSession } from './meetLink';

const row = (over: Partial<LinkedSession> = {}): LinkedSession => ({
  order_id: 'lama', buddy_name: 'Budi', whatsapp: '6281234567890',
  meet_link: 'https://meet.google.com/lama', created_at: '2026-10-01T10:00:00Z', ...over,
});
const buddy = { order_id: 'baru', buddy_name: 'Budi', whatsapp: '6281234567890' };

describe('suggestMeetLink', () => {
  it('kosong bila buddy belum pernah punya link', () => {
    expect(suggestMeetLink([], buddy)).toBe('');
  });
  it('memakai link terbaru milik buddy yang sama', () => {
    const rows = [
      row({ meet_link: 'https://meet.google.com/baru', created_at: '2026-11-01T10:00:00Z' }),
      row(),
    ];
    expect(suggestMeetLink(rows, buddy)).toBe('https://meet.google.com/baru');
  });
  it('mendahulukan link dari order yang sama', () => {
    const rows = [
      row({ meet_link: 'https://meet.google.com/lain', created_at: '2026-11-20T10:00:00Z' }),
      row({ order_id: 'baru', meet_link: 'https://meet.google.com/ini' }),
    ];
    expect(suggestMeetLink(rows, buddy)).toBe('https://meet.google.com/ini');
  });
  it('mengenali buddy walau penulisan nama dan nomor berbeda', () => {
    expect(suggestMeetLink([row({ buddy_name: ' budi ', whatsapp: '081234567890' })], buddy)).toBe('https://meet.google.com/lama');
    expect(suggestMeetLink([row({ whatsapp: null })], buddy)).toBe('https://meet.google.com/lama');
  });
  it('tidak memakai link buddy lain', () => {
    // nomor sama bisa milik orang tua dengan dua anak
    expect(suggestMeetLink([row({ buddy_name: 'Sari' })], buddy)).toBe('');
    // nama sama, nomor berbeda
    expect(suggestMeetLink([row({ whatsapp: '6289999999999' })], buddy)).toBe('');
  });
});
