import { useEffect, useState } from 'react';
import { Download, Loader2 } from 'lucide-react';
import { fetchRecapData } from '../lib/api/recap';
import { downloadCsv } from '../lib/download';
import { formatRupiah, todayWib } from '../lib/orderView';
import { buildRecap, monthLabel, recapCsv, recapYears, type RecapInput } from '../lib/recap';

function Table({ head, rows, foot }: { head: string[]; rows: Array<Array<string | number>>; foot?: Array<string | number> }) {
  const align = (i: number) => (i === 0 ? 'text-left' : 'text-right');
  return (
    <div className="card overflow-x-auto">
      <table className="w-full text-sm whitespace-nowrap">
        <thead>
          <tr className="text-[var(--mute)]">
            {head.map((h, i) => <th key={h} className={`px-4 py-3 ${align(i)}`}>{h}</th>)}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r[0]} className="border-t border-[var(--line)]">
              {r.map((c, i) => <td key={i} className={`px-4 py-3 ${align(i)} ${i === 0 ? 'font-semibold text-[var(--ink)]' : ''}`}>{c}</td>)}
            </tr>
          ))}
        </tbody>
        {foot && (
          <tfoot>
            <tr className="border-t-2 border-[var(--line)] bg-[var(--soft)] font-bold text-[var(--ink)]">
              {foot.map((c, i) => <td key={i} className={`px-4 py-3 ${align(i)}`}>{c}</td>)}
            </tr>
          </tfoot>
        )}
      </table>
    </div>
  );
}

export function RecapPage() {
  const [data, setData] = useState<RecapInput | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [year, setYear] = useState<number | null>(null);
  const [month, setMonth] = useState('all');

  useEffect(() => {
    fetchRecapData()
      .then(setData)
      .catch((e) => setError(`Rekap gagal dimuat: ${e.message}`));
  }, []);

  const years = data ? recapYears(data) : [];
  const shown = year ?? years[0] ?? Number(todayWib().slice(0, 4));
  const recap = data ? buildRecap(data, shown, month) : null;
  const money = (m: { orders: number; revenue: number; tutor: number; share: number }) =>
    [m.orders, formatRupiah(m.revenue), formatRupiah(m.tutor), formatRupiah(m.share)];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-[var(--ink)]">Rekap Pendapatan</h1>
          <p className="text-sm text-[var(--mute)] mt-1">Per bulan order. Uang masuk dihitung menurut tanggal bayar.</p>
        </div>
        {recap && recap.months.length > 0 && (
          <div className="flex items-center gap-2">
            <select className="inp !w-auto" aria-label="Tahun" value={shown} onChange={(e) => { setYear(Number(e.target.value)); setMonth('all'); }}>
              {years.map((y) => <option key={y} value={y}>{y}</option>)}
            </select>
            <button type="button" className="btn whitespace-nowrap" onClick={() => downloadCsv(`rekap-${shown}.csv`, recapCsv(recap))}>
              <Download size={16} />
              Ekspor CSV
            </button>
          </div>
        )}
      </div>

      {error && <p role="alert" className="bg-[#FEE2E2] border border-[#FCA5A5] text-[#991B1B] text-sm rounded-xl p-4">{error}</p>}

      {!recap && !error && (
        <div className="flex items-center gap-2 text-[var(--mute)] font-semibold py-10">
          <Loader2 className="animate-spin" size={18} /> Memuat rekap...
        </div>
      )}

      {recap && recap.months.length === 0 && <div className="card p-8 text-center text-[var(--mute)]">Belum ada data order.</div>}

      {recap && recap.months.length > 0 && (
        <>
          <Table
            head={['Bulan', 'Order', 'Pendapatan', 'Hak tutor', 'Study Buddy', 'Uang masuk', 'Refund']}
            rows={recap.months.map((m) => [monthLabel(m.month), ...money(m), formatRupiah(m.received), formatRupiah(m.refund)])}
            foot={['Total', ...money(recap.total), formatRupiah(recap.total.received), formatRupiah(recap.total.refund)]}
          />

          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-bold text-[var(--ink)]">Per kategori layanan</h2>
            <select className="inp !w-auto" aria-label="Bulan kategori" value={month} onChange={(e) => setMonth(e.target.value)}>
              <option value="all">Semua bulan {shown}</option>
              {recap.months.map((m) => <option key={m.month} value={m.month}>{monthLabel(m.month)}</option>)}
            </select>
          </div>
          {recap.categories.length > 0 ? (
            <Table head={['Kategori', 'Order', 'Pendapatan', 'Hak tutor', 'Study Buddy']} rows={recap.categories.map((c) => [c.category, ...money(c)])} />
          ) : (
            <div className="card p-6 text-center text-sm text-[var(--mute)]">Tidak ada order pada bulan ini.</div>
          )}

          <ul className="text-xs text-[var(--mute)] list-disc pl-5 space-y-1">
            <li>Pendapatan: nilai sesi yang tidak batal ditambah extend. Order batal hanya menghitung sesi yang sudah terlaksana.</li>
            <li>Paket yang sesinya belum diisi belum terhitung.</li>
            <li>Hak tutor: bagian tutor ditambah bonus, dikurangi potongan. Study Buddy: pendapatan dikurangi hak tutor.</li>
            <li>Refund hanya dicatat dan tidak mengurangi pendapatan.</li>
          </ul>
        </>
      )}
    </div>
  );
}
