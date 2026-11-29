import { buildSlip, type Payroll } from '../../lib/payslip';
import { formatRupiah } from '../../lib/orderView';
import { formatPeriod } from '../../types/payroll';

const tanggal = (iso: string) => new Date(`${iso}T00:00:00`).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
const HEADS = ['No', 'Tanggal Kelas', 'Nama Buddy', 'Materi', 'Jml Sesi', 'Rate per Sesi', 'Sub-Total', 'Potongan', 'Hak Tutor', 'Keterangan Potongan'];
const cell = 'border border-[var(--line)] !px-2 !py-1.5 align-top';

export function Payslip({ payroll, demo }: { payroll: Payroll; demo: boolean }) {
  const slip = buildSlip(payroll);
  return (
    <article className="print-area card p-5 space-y-5 print:p-0 print:space-y-3 text-sm text-[var(--ink)]">
      <header className="text-center">
        <p className="text-lg font-extrabold">STUDY BUDDY</p>
        <p className="font-bold">SLIP PEMBAYARAN GAJI TUTOR</p>
        {demo && <p className="font-extrabold text-[#991B1B]">CONTOH, BUKAN SLIP ASLI</p>}
      </header>
      <p>
        Nama Tutor: <strong>{payroll.tutor_name}</strong>
        <br />
        Periode: <strong>{formatPeriod(payroll.month, payroll.year)}</strong>
      </p>

      <section className="space-y-2">
        <h3 className="font-bold">A. Rincian Sesi</h3>
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-xs">
            <thead>
              <tr>{HEADS.map((h) => <th key={h} className={`${cell} text-left`}>{h}</th>)}</tr>
            </thead>
            <tbody>
              {slip.lines.map((l, i) => (
                <tr key={l.key}>
                  <td className={cell}>{i + 1}</td>
                  <td className={cell}>{l.date ? tanggal(l.date) : l.date_note || '-'}</td>
                  <td className={cell}>{l.buddy}</td>
                  <td className={cell}>{l.materi || '-'}</td>
                  <td className={cell}>{l.sessions ?? '-'}</td>
                  <td className={cell}>{l.rate === null ? '-' : formatRupiah(l.rate)}</td>
                  <td className={cell}>{formatRupiah(l.subtotal)}</td>
                  <td className={cell}>{formatRupiah(l.deduction)}</td>
                  <td className={`${cell} font-semibold`}>{formatRupiah(l.due)}</td>
                  <td className={cell}>{l.note}</td>
                </tr>
              ))}
              <tr className="font-bold">
                <td className={cell} colSpan={8}>TOTAL HAK TUTOR</td>
                <td className={cell} colSpan={2}>{formatRupiah(slip.totalDue)}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <section>
        <h3 className="font-bold">B. Beban Lain-lain</h3>
        <p className="text-[var(--mute)]">Tidak ada.</p>
      </section>

      <section className="space-y-1">
        <h3 className="font-bold">C. Rekonsiliasi</h3>
        <dl className="grid grid-cols-[12rem_1fr] gap-y-1">
          <dt>Total Hak Tutor</dt><dd>{formatRupiah(slip.totalDue)}</dd>
          <dt>Sudah Ditransfer</dt><dd>{formatRupiah(slip.transferred)}</dd>
          <dt className="font-bold">Sisa</dt><dd className="font-bold">{formatRupiah(slip.remaining)}</dd>
        </dl>
      </section>

      <footer className="flex justify-end pt-2">
        <div className="text-center w-52">
          <p>Manajemen Study Buddy</p>
          <div className="h-20 print:h-16" />
          <p className="border-t border-[var(--ink)] pt-1 text-xs text-[var(--mute)]">Tanda tangan dan cap</p>
        </div>
      </footer>
    </article>
  );
}
