import { supabase } from '../supabase';
import type { DashboardInput } from '../dashboard';
import { fetchOrders, fetchSchedule, type ScheduleSession } from './orderAdmin';
import { fetchPaymentData } from './paymentAdmin';
import { countNewApplications } from './tutorApplications';

async function fetchLeadStatuses(): Promise<DashboardInput['leads']> {
  // select('*') agar tetap jalan walau kolom deleted_at belum ada
  const { data, error } = await supabase.from('manual_orders').select('*');
  if (error) throw error;
  return data ?? [];
}

export async function fetchDashboardInput(): Promise<DashboardInput<ScheduleSession>> {
  const [orders, money, sessions, leads, newApplicants] = await Promise.all([
    fetchOrders(),
    fetchPaymentData(),
    fetchSchedule(),
    fetchLeadStatuses(),
    countNewApplications(),
  ]);
  return { orders, money, sessions, leads, newApplicants };
}
