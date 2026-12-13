import { useEffect, useState } from 'react';
import { Logo } from '../ui/Logo';
import { fetchBusinessOrDefault } from '../../lib/api/settings';
import { DEFAULT_BUSINESS } from '../../lib/business';
import { buildSlip, type Payroll } from '../../lib/payslip';
import { formatRupiah } from '../../lib/orderView';
import { formatPeriod } from '../../lib/payroll';

const tanggal = (iso: string) => new Date(`${iso}T00:00:00`).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
const HEADS = ['No', 'Tanggal Kelas', 'Nama Buddy', 'Materi / Deskripsi Kelas', 'Jml Sesi', 'Rate per Sesi', 'Sub-Total', 'Potongan', 'Hak Tutor', 'Keterangan Potongan'];
const cell = 'border border-[var(--line)] !px-2 !py-1.5 align-top';
const judul = 'font-bold text-[#1F4E79]';

export function Payslip({ payroll }: { payroll: Payroll }) {
  const slip = buildSlip(payroll);
  const [info, setInfo] = useState(DEFAULT_BUSINESS);
  useEffect(() => {
    fetchBusinessOrDefault().then(setInfo);
  }, []);
  return (
    <article className="print-area card p-5 space-y-5 print:p-0 print:space-y-3 text-sm text-[var(--ink)]">
      <header className="text-center">
        <div className="flex justify-center"><Logo size={48} /></div>
        <p className="font-bold">SLIP PEMBAYARAN GAJI TUTOR</p>
        <p className="text-xs italic text-[var(--mute)]">Dokumen ini berfungsi sebagai pencocokan data (rekonsiliasi) hak tutor dan riwayat transfer.</p>
      </header>
      <p>
        Nama Tutor: <strong>{payroll.tutor_name}</strong>
        <br />
        Periode Kelas: <strong>{formatPeriod(payroll.month, payroll.year)}</strong>
      </p>

      <section className="space-y-2">
        <h3 className={judul}>A. RINCIAN SESI MENGAJAR (HAK TUTOR)</h3>
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-xs">
            <thead>
              <tr>{HEADS.map((h) => <th key={h} className={`${cell} text-center !bg-[#1F4E79] !text-white`}>{h}</th>)}</tr>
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
                <td className={`${cell} text-right !bg-[#DDEBF7]`} colSpan={8}>TOTAL HAK TUTOR (A)</td>
                <td className={cell} colSpan={2}>{formatRupiah(slip.totalDue)}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <section className="space-y-1">
        <h3 className={judul}>C. KESIMPULAN REKONSILIASI</h3>
        <dl className="grid grid-cols-[14rem_1fr] gap-x-2 gap-y-1">
          <dt>Total Hak Tutor</dt><dd>{formatRupiah(slip.totalDue)}</dd>
          <dt>Total Sudah Ditransfer</dt>
          <dd>
            {formatRupiah(slip.transferred)}{' '}
            <span className="text-xs italic text-[var(--mute)]">(Jika ingin bukti transfer dapat menghubungi tim Study Buddy)</span>
          </dd>
          <dt className="font-bold">SISA / KEKURANGAN BAYAR</dt><dd className="font-bold text-[#C00000]">{formatRupiah(slip.remaining)}</dd>
        </dl>
      </section>

      <footer className="flex flex-wrap items-end justify-between gap-4 pt-2">
        <div className="text-xs">
          <p>Keterangan:</p>
          {info.slip_note.split('\n').filter(Boolean).map((line, i) => <p key={i}>- {line}</p>)}
        </div>
        <div className="text-center w-52 ml-auto">
          <p>Mengetahui,</p>
          {/* ruang cap dan tanda tangan manual */}
          <div className="h-20 print:h-16" />
          <p>{info.slip_signer}</p>
          <p className="font-bold">Manajemen Study Buddy</p>
        </div>
      </footer>
    </article>
  );
}
