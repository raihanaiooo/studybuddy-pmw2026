/** Ringkasan Dashboard dari order dan sesi (tanpa React agar bisa diuji). */
import { outstandingBills, paymentsInMonth, sumAmount, type BillOrder, type PaymentRow } from './payments';
import { filterSchedule, groupByDate, type ScheduleRow } from './schedule';

export interface DashboardOrder {
  id: string;
  form_no: string;
  buddy_name: string;
  status: 'progress' | 'done' | 'batal';
  sessions_total: number;
  sessions_done: number;
  valid_until: string | null;
}

export interface DashboardInput<S extends ScheduleRow = ScheduleRow> {
  orders: DashboardOrder[];
  money: { orders: BillOrder[]; extends_: Array<{ order_id: string; amount: number }>; payments: PaymentRow[] };
  sessions: S[];
  leads: Array<{ status: string; deleted_at?: string | null }>;
  newApplicants: number;
}

const DAYS_AHEAD = 7;

const addDays = (date: string, days: number): string => {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
};

export function buildDashboard<S extends ScheduleRow>(input: DashboardInput<S>, today: string) {
  const { orders, money, sessions, leads } = input;
  const until = addDays(today, DAYS_AHEAD);
  const upcoming = filterSchedule(sessions, 'upcoming', today, '').filter((s) => !!s.session_date && s.session_date <= until);
  return {
    activeOrders: orders.filter((o) => o.status === 'progress').length,
    outstanding: sumAmount(outstandingBills(money.orders, money.extends_, money.payments).map((b) => b.remaining)),
    receivedThisMonth: sumAmount(paymentsInMonth(money.payments, today.slice(0, 7)).map((p) => p.amount)),
    newApplicants: input.newApplicants,
    overdueSessions: filterSchedule(sessions, 'overdue', today, '').length,
    waitingLeads: leads.filter((l) => l.status === 'pending' && !l.deleted_at).length,
    expiring: orders
      .filter((o) => o.status === 'progress' && !!o.valid_until && o.valid_until <= until && o.sessions_total > o.sessions_done)
      .map((o) => ({ ...o, valid_until: o.valid_until as string, sessionsLeft: o.sessions_total - o.sessions_done, expired: (o.valid_until as string) < today }))
      .sort((a, b) => a.valid_until.localeCompare(b.valid_until)),
    upcoming: groupByDate(upcoming, 'asc').flatMap((g) => g.rows),
  };
}
