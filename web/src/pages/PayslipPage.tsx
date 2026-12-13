import { useCallback, useEffect, useState } from 'react';
import { Calculator, Loader2, Printer } from 'lucide-react';
import { Payslip } from '../components/payroll/Payslip';
import { addTransfer, fetchPayrolls, generatePayroll, removeTransfer } from '../lib/api/payroll';
import { askConfirm, showAlert } from '../lib/dialogs';
import { amountText } from '../lib/orderInput';
import { formatRupiah, todayWib } from '../lib/orderView';
import { formatPeriod, parseMonth, payrollErrorMessage } from '../lib/payroll';
import { buildSlip, validateTransfer, type Payroll } from '../lib/payslip';

const date = (iso: string) => new Date(`${iso}T00:00:00`).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
const toError = (e: unknown) => payrollErrorMessage(e as { code?: string; message?: string });

export function PayslipPage() {
  const [monthText, setMonthText] = useState(() => todayWib().slice(0, 7));
  const [payrolls, setPayrolls] = useState<Payroll[] | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const period = parseMonth(monthText);

  const load = useCallback(async () => {
    const p = parseMonth(monthText);
    if (!p) return;
    try {
      setPayrolls(await fetchPayrolls(p.month, p.year));
      setError(null);
    } catch (e) {
      setError(toError(e));
    }
  }, [monthText]);

  useEffect(() => {
    setPayrolls(null);
    load();
  }, [load]);

  const selected = payrolls?.find((p) => p.id === selectedId) ?? payrolls?.[0] ?? null;

  async function run(action: () => Promise<void>) {
    setBusy(true);
    try {
      await action();
      await load();
    } catch (e) {
      await showAlert(toError(e));
    } finally {
      setBusy(false);
    }
  }

  async function calculate() {
    if (!period) return;
    const label = formatPeriod(period.month, period.year);
    const ok = await askConfirm(
      `Hitung payroll ${label}?\n\nSesi selesai yang belum dibayar sampai akhir ${label} ikut dihitung. Paket masuk setelah semua sesinya selesai. Payroll yang sudah ada transfernya tidak berubah.`
    );
    if (ok) await run(() => generatePayroll(period.month, period.year));
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-extrabold text-[var(--ink)]">Payroll</h1>
        <p className="text-sm text-[var(--mute)] mt-1">Gaji tutor per bulan, transfer, dan slipnya.</p>
      </div>

      <div className="card p-4 flex flex-wrap items-end gap-3">
        <label className="block">
          <span className="text-xs font-semibold text-[var(--mute)]">Bulan</span>
          <input type="month" className="inp mt-1" value={monthText} onChange={(e) => setMonthText(e.target.value)} />
        </label>
        <button type="button" className="btn btn-p" disabled={!period || busy} onClick={calculate}>
          <Calculator size={16} />
          {busy ? 'Memproses...' : payrolls?.length ? 'Hitung ulang' : 'Buat payroll'}
        </button>
      </div>

      {error && <p role="alert" className="bg-[#FEE2E2] border border-[#FCA5A5] text-[#991B1B] text-sm rounded-xl p-4">{error}</p>}

      {!payrolls && !error && period && (
        <div className="flex items-center gap-2 text-[var(--mute)] font-semibold py-10">
          <Loader2 className="animate-spin" size={18} /> Memuat payroll...
        </div>
      )}

      {payrolls?.length === 0 && period && (
        <div className="card p-8 text-center text-[var(--mute)]">Belum ada payroll {formatPeriod(period.month, period.year)}.</div>
      )}

      {selected && payrolls && (
        <>
          <div className="card overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-[var(--mute)]">
                  {['Tutor', 'Sesi', 'Hak', 'Ditransfer', 'Sisa', ''].map((h, i) => <th key={i} className="px-4 py-3">{h}</th>)}
                </tr>
              </thead>
              <tbody>
                {payrolls.map((p) => {
                  const s = buildSlip(p);
                  return (
                    <tr key={p.id} className={`border-t border-[var(--line)] ${p.id === selected.id ? 'bg-[var(--soft)]' : ''}`}>
                      <td className="px-4 py-3 font-semibold text-[var(--ink)]">{p.tutor_name}</td>
                      <td className="px-4 py-3">{s.totalSessions}</td>
                      <td className="px-4 py-3">{formatRupiah(s.totalDue)}</td>
                      <td className="px-4 py-3">{formatRupiah(s.transferred)}</td>
                      <td className="px-4 py-3 font-semibold">{s.totalDue > 0 && s.remaining <= 0 ? 'Lunas' : formatRupiah(s.remaining)}</td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <button type="button" className="seg" aria-pressed={p.id === selected.id} onClick={() => setSelectedId(p.id)}>Lihat slip</button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <Transfers key={selected.id} payroll={selected} busy={busy} run={run} />
          <Payslip payroll={selected} />
        </>
      )}
    </div>
  );
}

function Transfers({ payroll, busy, run }: { payroll: Payroll; busy: boolean; run: (action: () => Promise<void>) => Promise<void> }) {
  const remaining = buildSlip(payroll).remaining;
  const [amount, setAmount] = useState('');
  const [day, setDay] = useState(todayWib());
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    // kosong berarti melunasi seluruh sisa
    const result = validateTransfer(amount || amountText(remaining), remaining);
    if (result.amount === undefined || !day) {
      setError(result.error ?? 'Isi tanggal transfer.');
      return;
    }
    setError(null);
    const value = result.amount;
    if (!(await askConfirm(`Catat transfer ${formatRupiah(value)} ke ${payroll.tutor_name} tanggal ${date(day)}?`))) return;
    await run(async () => {
      await addTransfer(payroll.id, value, day);
      setAmount('');
    });
  }

  async function remove(id: string, value: number) {
    if (!(await askConfirm(`Hapus catatan transfer ${formatRupiah(value)}? Uang yang sudah dikirim tidak ikut kembali.`))) return;
    await run(() => removeTransfer(id));
  }

  return (
    <div className="card p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-bold text-[var(--ink)]">Transfer ke {payroll.tutor_name}</h2>
        <button type="button" className="btn" onClick={() => window.print()}>
          <Printer size={16} />
          Cetak / PDF
        </button>
      </div>

      {payroll.transfers.length > 0 && (
        <ul className="divide-y divide-[var(--line)] text-sm">
          {payroll.transfers.map((t) => (
            <li key={t.id} className="py-2 flex flex-wrap items-center gap-x-3 gap-y-1">
              <span className="w-28">{date(t.date)}</span>
              <b className="text-[var(--ink)]">{formatRupiah(t.amount)}</b>
              <span className="flex-1 text-[var(--mute)]">{t.note}</span>
              <button type="button" className="btn !py-1 !px-2.5 text-xs" disabled={busy} onClick={() => remove(t.id, t.amount)}>Hapus</button>
            </li>
          ))}
        </ul>
      )}

      {remaining > 0 ? (
        <form onSubmit={submit} noValidate className="flex flex-wrap items-end gap-3">
          <label className="block">
            <span className="text-xs font-semibold text-[var(--mute)]">Nominal (sisa {formatRupiah(remaining)})</span>
            <input className="inp mt-1" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder={amountText(remaining)} />
          </label>
          <label className="block">
            <span className="text-xs font-semibold text-[var(--mute)]">Tanggal transfer</span>
            <input type="date" className="inp mt-1" value={day} onChange={(e) => setDay(e.target.value)} />
          </label>
          <button type="submit" className="btn btn-p" disabled={busy}>Catat transfer</button>
          <p className="w-full text-xs text-[var(--mute)]">Kosongkan nominal untuk melunasi seluruh sisa.</p>
          {error && <p role="alert" className="w-full text-xs font-semibold text-[#991B1B]">{error}</p>}
        </form>
      ) : (
        <p className="text-sm text-[var(--mute)]">Tidak ada sisa yang perlu ditransfer.</p>
      )}
    </div>
  );
}
