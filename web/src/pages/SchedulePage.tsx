import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { AlertCircle, Check, Loader2, MessageCircle, Pencil, Search } from 'lucide-react';
import { fetchSchedule, fetchTutorChoices, updateSession, type ScheduleSession, type TutorChoice } from '../lib/api/orderAdmin';
import { SessionModal } from '../components/order/SessionModal';
import { allocatedSessions, orderSaveMessage } from '../lib/orderInput';
import { sessionStatusLabel, todayWib } from '../lib/orderView';
import { filterSchedule, groupByDate, type ScheduleTab } from '../lib/schedule';
import { askConfirm, showAlert } from '../lib/dialogs';
import { fetchTemplatesOrDefault } from '../lib/api/settings';
import { DEFAULT_TEMPLATES, classInfoLink } from '../lib/waTemplates';

const TABS: Array<{ key: ScheduleTab; label: string; empty: string }> = [
  { key: 'today', label: 'Hari ini', empty: 'Tidak ada sesi hari ini.' },
  { key: 'week', label: 'Minggu ini', empty: 'Tidak ada sesi minggu ini.' },
  { key: 'overdue', label: 'Belum ditandai', empty: 'Semua sesi yang sudah lewat sudah ditandai.' },
  { key: 'upcoming', label: 'Akan datang', empty: 'Belum ada sesi terjadwal.' },
  { key: 'all', label: 'Semua', empty: 'Belum ada sesi.' },
];

/** Info pra-kelas ke buddy; WhatsApp hanya dibuka, admin yang menekan kirim. */
function ClassInfoButton({ session, template }: { session: ScheduleSession; template: string }) {
  const { url, problem } = classInfoLink(session, template);
  if (!url) return <span className="text-xs text-[var(--mute)]">{problem}</span>;
  return (
    <a href={url} target="_blank" rel="noreferrer" className="btn !py-1.5 !px-2.5 text-xs">
      <MessageCircle size={16} /> Info kelas
    </a>
  );
}

function dayLabel(date: string | null, today: string) {
  if (!date) return 'Tanpa tanggal';
  const text = new Date(`${date}T00:00:00`).toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  return date === today ? `Hari ini · ${text}` : text;
}

export function SchedulePage() {
  const [rows, setRows] = useState<ScheduleSession[]>([]);
  const [tutors, setTutors] = useState<TutorChoice[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [params] = useSearchParams();
  // Dashboard bisa membuka tab tertentu lewat ?tab=
  const [tab, setTab] = useState<ScheduleTab>(() => TABS.find((t) => t.key === params.get('tab'))?.key ?? 'today');
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState<ScheduleSession | null>(null);
  const [template, setTemplate] = useState(DEFAULT_TEMPLATES.info_kelas);
  const today = todayWib();

  useEffect(() => {
    fetchTemplatesOrDefault().then((t) => setTemplate(t.info_kelas));
  }, []);

  const load = useCallback(() => {
    fetchSchedule()
      .then((r) => {
        setRows(r);
        setError(null);
      })
      .catch((e) => setError(orderSaveMessage(e)))
      .finally(() => setLoading(false));
  }, []);

  useEffect(load, [load]);

  useEffect(() => {
    fetchTutorChoices()
      .then(setTutors)
      .catch((e) => showAlert(`Daftar tutor gagal dimuat: ${orderSaveMessage(e)}`));
  }, []);

  const counts = useMemo(
    () => Object.fromEntries(TABS.map((t) => [t.key, filterSchedule(rows, t.key, today, '').length])) as Record<ScheduleTab, number>,
    [rows, today]
  );
  const groups = useMemo(
    () => groupByDate(filterSchedule(rows, tab, today, search), tab === 'all' || tab === 'overdue' ? 'desc' : 'asc'),
    [rows, tab, today, search]
  );

  async function markDone(r: ScheduleSession) {
    if (!(await askConfirm(`Tandai sesi ${r.order.buddy_name} (${r.order.form_no}) selesai?`))) return;
    try {
      await updateSession(r.id, { status: 'selesai' });
      load();
    } catch (e) {
      await showAlert(orderSaveMessage(e as { code?: string; message?: string }));
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-[var(--ink)]">Jadwal</h1>
        <p className="text-sm text-[var(--mute)]">Sesi dari semua order. Sesi baru ditambahkan dari halaman detail order.</p>
      </div>

      <div className="card p-4 space-y-3">
        <div className="relative w-full sm:max-w-xs">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--mute)] pointer-events-none" size={18} />
          <input type="text" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Cari tutor, buddy, nomor FO, mapel..." className="inp !pl-10" />
        </div>
        <div className="flex flex-wrap gap-2">
          {TABS.map((t) => (
            <button
              key={t.key}
              type="button"
              aria-pressed={tab === t.key}
              onClick={() => setTab(t.key)}
              className={`px-4 py-1.5 rounded-lg border font-semibold text-sm ${tab === t.key ? 'bg-[var(--blue)] border-[var(--blue)] text-white' : 'border-[var(--line)] text-[var(--ink)] hover:bg-[var(--hov)]'}`}
            >
              {t.label} <span className={tab === t.key ? 'text-white/80' : 'text-[var(--mute)]'}>{counts[t.key]}</span>
            </button>
          ))}
        </div>
      </div>

      {loading && (
        <div className="flex items-center gap-2 text-[var(--mute)] font-semibold py-10">
          <Loader2 className="animate-spin" size={18} /> Memuat jadwal...
        </div>
      )}
      {error && (
        <div className="bg-[#FEE2E2] border border-[#FCA5A5] text-[#991B1B] text-sm rounded-xl p-4 flex items-start gap-2">
          <AlertCircle size={18} className="shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}
      {!loading && !error && groups.length === 0 && (
        <div className="card p-10 text-center text-[var(--mute)]">{search.trim() ? 'Tidak ada sesi yang cocok.' : TABS.find((t) => t.key === tab)!.empty}</div>
      )}

      {!loading &&
        !error &&
        groups.map((g) => (
          <section key={g.date ?? 'tanpa'} className="space-y-2">
            <h2 className="font-bold text-[var(--ink)]">{dayLabel(g.date, today)}</h2>
            <div className="card divide-y divide-[var(--line)]">
              {g.rows.map((r) => (
                <div key={r.id} className="p-4 flex flex-wrap items-center gap-x-4 gap-y-2">
                  <p className="w-24 font-bold text-[var(--ink)]">
                    {r.start_time ? `${r.start_time.slice(0, 5)} ${r.tz ?? ''}` : <span className="font-normal text-sm text-[var(--mute)]">{r.date_note ?? 'Jam -'}</span>}
                  </p>
                  <div className="flex-1 min-w-[200px]">
                    <p className="font-semibold text-[var(--ink)]">
                      {r.order.buddy_name} <span className="text-[var(--mute)] font-normal">dengan</span> {r.recipient === 'kas' ? 'Sesi hangus (kas)' : r.tutor_name ?? 'Tutor'}
                    </p>
                    <p className="text-xs text-[var(--mute)]">
                      <Link to={`/order/${r.order_id}`} className="font-bold text-[var(--blue)] hover:underline">{r.order.form_no}</Link>
                      {' · '}
                      {[r.order.subject, r.order.service_name, `${r.sessions_count} sesi`].filter(Boolean).join(' · ')}
                    </p>
                  </div>
                  {r.meet_link && (
                    <a href={r.meet_link} target="_blank" rel="noreferrer" className="text-sm font-semibold text-[var(--blue)] hover:underline">Buka GMeet</a>
                  )}
                  <span className={`badge ${r.status === 'selesai' ? 'b-done' : r.status === 'batal' ? 'b-no' : 'b-pending'}`}><i />{sessionStatusLabel(r.status)}</span>
                  <div className="flex flex-wrap items-center gap-1">
                    {r.status === 'terjadwal' && r.recipient !== 'kas' && <ClassInfoButton session={r} template={template} />}
                    {r.status === 'terjadwal' && (
                      <button type="button" className="btn !py-1.5 !px-2.5 text-xs" onClick={() => markDone(r)}><Check size={16} /> Selesai</button>
                    )}
                    <button type="button" className="btn !py-1.5 !px-2.5 text-xs" onClick={() => setEditing(r)}><Pencil size={16} /> Ubah</button>
                  </div>
                </div>
              ))}
            </div>
          </section>
        ))}

      {editing && (
        <SessionModal
          orderId={editing.order_id}
          session={editing}
          remaining={editing.order.sessions_total - allocatedSessions(rows.filter((r) => r.order_id === editing.order_id), editing.id)}
          tutors={tutors}
          paymentStatus={editing.payment_status}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            load();
          }}
        />
      )}
    </div>
  );
}
