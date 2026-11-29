import { useState } from 'react';
import { Printer } from 'lucide-react';
import { Payslip } from '../components/payroll/Payslip';
import { buildSlip, validateTransfer, type Payroll } from '../lib/payslip';
import { DEMO_PAYROLLS } from '../lib/payslipDemo';
import { formatRupiah, todayWib } from '../lib/orderView';
import { formatPeriod } from '../types/payroll';

export function PayslipPage() {
  const [payrolls, setPayrolls] = useState<Payroll[]>(DEMO_PAYROLLS);
  const [selectedId, setSelectedId] = useState(DEMO_PAYROLLS[0].id);
  const [amount, setAmount] = useState('');
  const [error, setError] = useState<string | null>(null);

  const selected = payrolls.find((p) => p.id === selectedId) ?? payrolls[0];
  const remaining = buildSlip(selected).remaining;

  function select(id: string) {
    setSelectedId(id);
    setAmount('');
    setError(null);
  }

  function addTransfer(e: React.FormEvent) {
    e.preventDefault();
    const result = validateTransfer(amount, remaining);
    if (result.amount === undefined) {
      setError(result.error ?? null);
      return;
    }
    const transfer = { id: `${selected.id}-${selected.transfers.length + 1}`, amount: result.amount, date: todayWib() };
    setPayrolls((list) => list.map((p) => (p.id === selected.id ? { ...p, transfers: [...p.transfers, transfer] } : p)));
    setAmount('');
    setError(null);
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-extrabold text-[var(--ink)]">Payroll</h1>
        <p className="text-sm text-[var(--mute)] mt-1">Gaji tutor per bulan dan slipnya. Periode {formatPeriod(selected.month, selected.year)}.</p>
      </div>

      <p className="bg-[#FEF3C7] border border-[#FCD34D] rounded-xl p-3 text-sm text-[#92400E]">
        Ini <strong>data contoh</strong>. Belum terhubung ke database, jadi isian transfer hilang saat halaman dimuat ulang.
      </p>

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
                  <td className="px-4 py-3 font-semibold">{s.remaining === 0 ? 'Lunas' : formatRupiah(s.remaining)}</td>
                  <td className="px-4 py-3 text-right">
                    <button type="button" className="seg" aria-pressed={p.id === selected.id} onClick={() => select(p.id)}>Lihat slip</button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="flex flex-wrap items-start justify-between gap-3">
        <form onSubmit={addTransfer} noValidate className="space-y-1">
          <label className="block text-xs font-semibold text-[var(--mute)]" htmlFor="transfer">
            Catat transfer untuk {selected.tutor_name}
          </label>
          <div className="flex gap-2">
            <input id="transfer" className="inp" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="150.000" disabled={remaining <= 0} />
            <button type="submit" className="btn btn-p" disabled={remaining <= 0}>Catat</button>
          </div>
          {error && <p role="alert" className="text-xs font-semibold text-[#991B1B]">{error}</p>}
        </form>
        <button type="button" className="btn" onClick={() => window.print()}>
          <Printer size={16} />
          Cetak / PDF
        </button>
      </div>

      <Payslip payroll={selected} demo />
    </div>
  );
}
