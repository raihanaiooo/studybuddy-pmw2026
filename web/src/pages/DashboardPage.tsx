import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, Banknote, ChevronRight, GraduationCap, Loader2, ShoppingCart, Wallet } from 'lucide-react';
import { PageHeader } from '../components/ui/PageHeader';
import { StatCard } from '../components/ui/StatCard';
import { fetchDashboardInput } from '../lib/api/dashboard';
import type { ScheduleSession } from '../lib/api/orderAdmin';
import { buildDashboard, type DashboardInput } from '../lib/dashboard';
import { orderSaveMessage } from '../lib/orderInput';
import { formatRupiah, todayWib } from '../lib/orderView';

const date = (iso: string) => new Date(`${iso}T00:00:00`).toLocaleDateString('id-ID', { weekday: 'short', day: 'numeric', month: 'short' });

function CardLink({ to, children }: { to: string; children: ReactNode }) {
  return <Link to={to} className="block rounded-2xl hover:-translate-y-0.5 transition-transform">{children}</Link>;
}

function ActionRow({ to, label, count }: { to: string; label: string; count: number }) {
  return (
    <li>
      <Link to={to} className="flex items-center gap-3 px-4 py-3 hover:bg-[var(--hov)]">
        <span className="flex-1 font-semibold text-[var(--ink)]">{label}</span>
        <span className="font-extrabold text-[var(--ink)]">{count}</span>
        <ChevronRight size={16} className="text-[var(--mute)]" aria-hidden />
      </Link>
    </li>
  );
}

export function DashboardPage() {
  const [data, setData] = useState<DashboardInput<ScheduleSession> | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    fetchDashboardInput()
      .then((d) => {
        setData(d);
        setError(null);
      })
      .catch((e) => setError(orderSaveMessage(e)));
  }, []);

  useEffect(load, [load]);

  const today = todayWib();
  const d = data ? buildDashboard(data, today) : null;
  const nothingPending = d && d.overdueSessions === 0 && d.waitingLeads === 0 && d.expiring.length === 0;

  return (
    <div className="space-y-6">
      <PageHeader title="Dashboard" subtitle="Yang sedang berjalan dan yang perlu ditindaklanjuti." />

      {error && (
        <div role="alert" className="bg-[#FEE2E2] border border-[#FCA5A5] text-[#991B1B] text-sm rounded-xl p-4 flex flex-wrap items-center gap-2">
          <AlertCircle size={18} className="shrink-0" />
          <span>Dashboard tidak bisa dimuat: {error}</span>
          <button type="button" onClick={load} className="btn ml-auto">Coba Lagi</button>
        </div>
      )}

      {!d && !error && (
        <div className="flex items-center gap-2 text-[var(--mute)] font-semibold py-10">
          <Loader2 className="animate-spin" size={18} /> Memuat ringkasan...
        </div>
      )}

      {d && (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 2xl:grid-cols-4 gap-4">
            <CardLink to="/order">
              <StatCard label="Order berjalan" value={d.activeOrders} icon={<ShoppingCart size={20} />} color="blue" />
            </CardLink>
            <CardLink to="/pembayaran">
              <StatCard label="Belum diterima" value={formatRupiah(d.outstanding)} icon={<Wallet size={20} />} color="yellow" />
            </CardLink>
            <CardLink to="/pembayaran">
              <StatCard label="Diterima bulan ini" value={formatRupiah(d.receivedThisMonth)} icon={<Banknote size={20} />} color="green" />
            </CardLink>
            <CardLink to="/tutors?tab=pelamar">
              <StatCard label="Pelamar baru" value={d.newApplicants} icon={<GraduationCap size={20} />} color="teal" />
            </CardLink>
          </div>

          <section className="space-y-2">
            <h2 className="text-lg font-bold text-[var(--ink)]">Perlu ditindaklanjuti</h2>
            {nothingPending ? (
              <div className="card p-6 text-center text-[var(--mute)]">Tidak ada yang menunggu.</div>
            ) : (
              <ul className="card divide-y divide-[var(--line)] overflow-hidden">
                {d.overdueSessions > 0 && <ActionRow to="/jadwal?tab=overdue" label="Sesi lewat yang belum ditandai" count={d.overdueSessions} />}
                {d.waitingLeads > 0 && <ActionRow to="/orders" label="Calon pelanggan berstatus Pending" count={d.waitingLeads} />}
                {d.expiring.length > 0 && (
                  <li className="px-4 py-3 space-y-2">
                    <p className="flex gap-3 font-semibold text-[var(--ink)]">
                      <span className="flex-1">Order hampir atau sudah hangus</span>
                      <span className="font-extrabold">{d.expiring.length}</span>
                    </p>
                    <ul className="space-y-1">
                      {d.expiring.map((o) => (
                        <li key={o.id} className="text-sm">
                          <Link to={`/order/${o.id}`} className="font-bold text-[var(--blue)] hover:underline">{o.form_no}</Link>{' '}
                          {o.buddy_name}: sisa {o.sessionsLeft} sesi,{' '}
                          <span className={o.expired ? 'font-bold text-[#991B1B]' : 'text-[var(--mute)]'}>
                            {o.expired ? 'hangus sejak' : 'berlaku sampai'} {date(o.valid_until)}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </li>
                )}
              </ul>
            )}
          </section>

          <section className="space-y-2">
            <h2 className="text-lg font-bold text-[var(--ink)]">Sesi hari ini dan 7 hari ke depan</h2>
            {d.upcoming.length === 0 ? (
              <div className="card p-6 text-center text-[var(--mute)]">Belum ada sesi terjadwal.</div>
            ) : (
              <ul className="card divide-y divide-[var(--line)]">
                {d.upcoming.map((s) => (
                  <li key={s.id} className="px-4 py-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
                    <span className="w-32 font-semibold text-[var(--ink)]">
                      {s.session_date === today ? 'Hari ini' : date(s.session_date as string)}
                    </span>
                    <span className="w-20 text-[var(--mute)]">{s.start_time ? `${s.start_time.slice(0, 5)} ${s.tz ?? ''}` : '-'}</span>
                    <span className="flex-1 min-w-[12rem]">
                      <b className="text-[var(--ink)]">{s.order.buddy_name}</b> dengan {s.tutor_name ?? '-'}
                      <span className="text-[var(--mute)]"> · {s.order.subject || s.order.service_name}</span>
                    </span>
                    <Link to={`/order/${s.order_id}`} className="font-bold text-[var(--blue)] hover:underline">{s.order.form_no}</Link>
                    {s.meet_link && (
                      <a href={s.meet_link} target="_blank" rel="noreferrer" className="font-semibold text-[var(--blue)] hover:underline">GMeet</a>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}
    </div>
  );
}
