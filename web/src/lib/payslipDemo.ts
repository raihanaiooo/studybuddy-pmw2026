/** Data contoh untuk mencoba tampilan payroll. Tidak berasal dari database dan tidak disimpan. */
import type { Payroll, SlipSession } from './payslip';

const sesi = (id: string, date: string, buddy: string, materi: string, count: number, rate: number): SlipSession => ({
  id, date, date_note: null, buddy_name: buddy, materi, sessions_count: count, rate, amount: count * rate, tutor_pct: 70,
});

export const DEMO_PAYROLLS: Payroll[] = [
  {
    id: 'contoh-a', tutor_name: 'Tutor Contoh A', month: 11, year: 2026,
    sessions: [
      sesi('a1', '2026-11-03', 'Buddy Contoh 1', 'Matematika', 4, 25000),
      sesi('a2', '2026-11-12', 'Buddy Contoh 2', 'Penalaran Matematika', 2, 40000),
    ],
    adjustments: [
      { id: 'a3', date: '2026-11-20', kind: 'bonus_tutor', buddy_name: 'Buddy Contoh 1', materi: 'Matematika', amount: 10000, tutor_pct: 70, note: 'Bonus contoh' },
    ],
    transfers: [{ id: 'ta1', amount: 50000, date: '2026-11-28' }],
  },
  {
    id: 'contoh-b', tutor_name: 'Tutor Contoh B', month: 11, year: 2026,
    sessions: [sesi('b1', '2026-11-08', 'Buddy Contoh 3', 'Bahasa Inggris', 8, 30000)],
    adjustments: [
      { id: 'b2', date: '2026-11-15', kind: 'potongan', buddy_name: 'Buddy Contoh 3', materi: 'Bahasa Inggris', amount: 8000, tutor_pct: 70, note: 'Potongan contoh' },
    ],
    transfers: [],
  },
];
