import { useEffect, useRef, useState } from 'react';
import { AUDIT_PAGE, fetchAdmins, fetchAudit, type AuditFilter } from '../../lib/api/auditLog';
import { AUDIT_TABLES, actionLabel, changedFields, rowTitle, tableLabel, type AuditRow } from '../../lib/auditLog';
import { orderSaveMessage } from '../../lib/orderInput';

const EMPTY: AuditFilter = { table: '', actor: '', from: '', to: '' };
const time = (iso: string) => new Date(iso).toLocaleString('id-ID', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });

export function AuditPanel() {
  const [filter, setFilter] = useState(EMPTY);
  const [rows, setRows] = useState<AuditRow[] | null>(null);
  const [more, setMore] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [admins, setAdmins] = useState<Array<{ id: string; full_name: string | null }>>([]);
  const request = useRef(0); // jawaban saringan lama diabaikan

  useEffect(() => {
    fetchAdmins().then(setAdmins).catch(() => {});
  }, []);

  async function load(offset: number) {
    const id = ++request.current;
    setBusy(true);
    setError(null);
    try {
      const next = await fetchAudit(filter, offset);
      if (id !== request.current) return;
      // baris baru yang masuk di antara dua halaman menggeser urutan; yang dobel dibuang
      setRows((old) => (offset === 0 ? next : [...(old ?? []), ...next.filter((n) => !old?.some((o) => o.id === n.id))]));
      setMore(next.length === AUDIT_PAGE);
    } catch (e) {
      if (id === request.current) setError(`Log tidak bisa dimuat: ${orderSaveMessage(e as Error)}`);
    } finally {
      if (id === request.current) setBusy(false);
    }
  }

  useEffect(() => {
    setRows(null);
    load(0);
  }, [filter]);

  const set = (key: keyof AuditFilter) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setFilter({ ...filter, [key]: e.target.value });
  const who = (actor: string | null) => (actor === null ? 'Sistem / pengunjung' : admins.find((a) => a.id === actor)?.full_name || `Pengguna ${actor.slice(0, 8)}`);

  return (
    <div className="space-y-4">
      <div className="card p-4 grid sm:grid-cols-4 gap-3">
        <label className="text-xs font-semibold text-[var(--mute)]">
          Jenis data
          <select className="inp mt-1" value={filter.table} onChange={set('table')}>
            <option value="">Semua</option>
            {Object.entries(AUDIT_TABLES).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
          </select>
        </label>
        <label className="text-xs font-semibold text-[var(--mute)]">
          Pelaku
          <select className="inp mt-1" value={filter.actor} onChange={set('actor')}>
            <option value="">Semua</option>
            {admins.map((a) => <option key={a.id} value={a.id}>{a.full_name || a.id.slice(0, 8)}</option>)}
            <option value="system">Sistem / pengunjung</option>
          </select>
        </label>
        <label className="text-xs font-semibold text-[var(--mute)]">
          Dari tanggal
          <input type="date" className="inp mt-1" value={filter.from} onChange={set('from')} />
        </label>
        <label className="text-xs font-semibold text-[var(--mute)]">
          Sampai tanggal
          <input type="date" className="inp mt-1" value={filter.to} onChange={set('to')} />
        </label>
      </div>

      {error && <p role="alert" className="text-sm font-semibold text-[#991B1B]">{error}</p>}
      {!rows && !error && <p className="text-[var(--mute)]">Memuat log...</p>}
      {rows?.length === 0 && <div className="card p-8 text-center text-[var(--mute)]">Tidak ada aktivitas untuk saringan ini.</div>}

      {rows && rows.length > 0 && (
        <ul className="card divide-y divide-[var(--line)]">
          {rows.map((r) => {
            const changes = changedFields(r.old_row, r.new_row);
            return (
              <li key={r.id} className="px-4 py-3 text-sm">
                <p className="text-[var(--ink)]">
                  <strong>{actionLabel(r.action)}</strong> {tableLabel(r.table_name)}: <span className="break-all">{rowTitle(r)}</span>
                </p>
                <p className="text-xs text-[var(--mute)]">{who(r.actor)} · {time(r.at)}</p>
                {changes.length > 0 && (
                  <details className="mt-1">
                    <summary className="cursor-pointer text-xs font-semibold text-[var(--mute)]">{changes.length} isian berubah</summary>
                    <dl className="mt-1 text-xs space-y-0.5">
                      {changes.map((c) => (
                        <div key={c.field} className="break-all">
                          <dt className="inline font-semibold">{c.field}: </dt>
                          <dd className="inline">{c.before} → {c.after}</dd>
                        </div>
                      ))}
                    </dl>
                  </details>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {rows && more && <button type="button" className="btn" disabled={busy} onClick={() => load(rows.length)}>{busy ? 'Memuat...' : 'Muat lebih banyak'}</button>}
    </div>
  );
}
