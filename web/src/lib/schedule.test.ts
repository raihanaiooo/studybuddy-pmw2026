import { describe, expect, it } from 'vitest';
import { filterSchedule, groupByDate, weekRange, type ScheduleRow } from './schedule';

const TODAY = '2026-11-26'; // Kamis

function row(id: string, patch: Partial<ScheduleRow> = {}): ScheduleRow {
  return {
    id, session_date: TODAY, start_time: '19:00:00', status: 'terjadwal', recipient: 'tutor', tutor_name: 'Tiara',
    order: { form_no: 'FO063', buddy_name: 'Budi', service_name: 'Exam Prep', subject: 'Fisika', status: 'progress' },
    ...patch,
  };
}

const rows = [
  row('hari-ini'),
  row('hari-ini-selesai', { status: 'selesai', start_time: '08:00:00' }),
  row('senin', { session_date: '2026-11-23', status: 'selesai' }),
  row('lewat', { session_date: '2026-11-20' }),
  row('minggu', { session_date: '2026-11-29' }),
  row('depan', { session_date: '2026-11-30' }),
  row('tanpa-tanggal', { session_date: null, start_time: null }),
  row('batal', { status: 'batal' }),
  row('kas', { recipient: 'kas', tutor_name: null }),
  row('order-batal', { order: { form_no: 'FO064', buddy_name: 'Sinta', service_name: 'X', subject: null, status: 'batal' } }),
];
const ids = (list: ScheduleRow[]) => list.map((r) => r.id).sort();

describe('weekRange', () => {
  it('Senin sampai Minggu dari tanggal itu', () => {
    expect(weekRange(TODAY)).toEqual({ from: '2026-11-23', to: '2026-11-29' });
    expect(weekRange('2026-11-29')).toEqual({ from: '2026-11-23', to: '2026-11-29' });
    expect(weekRange('2026-11-30')).toEqual({ from: '2026-11-30', to: '2026-12-06' });
  });
});

describe('filterSchedule', () => {
  it('hari ini: tanpa sesi batal, sesi hangus, dan order batal', () => {
    expect(ids(filterSchedule(rows, 'today', TODAY, ''))).toEqual(['hari-ini', 'hari-ini-selesai']);
  });
  it('minggu ini', () => {
    expect(ids(filterSchedule(rows, 'week', TODAY, ''))).toEqual(['hari-ini', 'hari-ini-selesai', 'minggu', 'senin']);
  });
  it('belum ditandai: terjadwal yang tanggalnya sudah lewat', () => {
    expect(ids(filterSchedule(rows, 'overdue', TODAY, ''))).toEqual(['lewat']);
  });
  it('akan datang termasuk yang belum bertanggal', () => {
    expect(ids(filterSchedule(rows, 'upcoming', TODAY, ''))).toEqual(['depan', 'hari-ini', 'minggu', 'tanpa-tanggal']);
  });
  it('semua memuat semuanya', () => {
    expect(filterSchedule(rows, 'all', TODAY, '')).toHaveLength(rows.length);
  });
  it('pencarian mencocokkan tutor, buddy, nomor FO, atau mapel', () => {
    expect(ids(filterSchedule(rows, 'all', TODAY, 'sinta'))).toEqual(['order-batal']);
    expect(ids(filterSchedule(rows, 'today', TODAY, 'TIARA'))).toEqual(['hari-ini', 'hari-ini-selesai']);
    expect(filterSchedule(rows, 'today', TODAY, 'tidak ada')).toEqual([]);
  });
});

describe('groupByDate', () => {
  const list = [row('c', { session_date: null, start_time: null }), row('b', { start_time: '20:00:00' }), row('a', { start_time: '08:00:00' }), row('d', { session_date: '2026-11-27' })];
  it('mengurutkan tanggal lalu jam, tanpa tanggal paling bawah', () => {
    const g = groupByDate(list, 'asc');
    expect(g.map((x) => x.date)).toEqual([TODAY, '2026-11-27', null]);
    expect(g[0].rows.map((r) => r.id)).toEqual(['a', 'b']);
  });
  it('terbaru dulu tetap menaruh tanpa tanggal di bawah', () => {
    expect(groupByDate(list, 'desc').map((x) => x.date)).toEqual(['2026-11-27', TODAY, null]);
  });
});
