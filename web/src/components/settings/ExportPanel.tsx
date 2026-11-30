import { useState } from 'react';
import { Download } from 'lucide-react';
import { buildExport, type ExportKind } from '../../lib/api/exports';
import { downloadCsv } from '../../lib/download';
import { orderSaveMessage } from '../../lib/orderInput';
import { todayWib } from '../../lib/orderView';

const ITEMS: Array<{ kind: ExportKind; label: string; hint: string }> = [
  { kind: 'order', label: 'Order', hint: 'Semua order beserta sesi selesai dan status bayar.' },
  { kind: 'sesi', label: 'Sesi', hint: 'Semua sesi: tanggal, tutor, nilai, dan bagian tutor.' },
  { kind: 'pembayaran', label: 'Pembayaran', hint: 'Semua pembayaran yang diterima dari buddy.' },
];

export function ExportPanel() {
  const [busy, setBusy] = useState<ExportKind | null>(null);
  const [message, setMessage] = useState<{ text: string; failed: boolean } | null>(null);

  async function run(kind: ExportKind, label: string) {
    setBusy(kind);
    setMessage(null);
    try {
      const { csv, count } = await buildExport(kind);
      if (count === 0) {
        setMessage({ text: `Belum ada data ${label.toLowerCase()}.`, failed: false });
        return;
      }
      downloadCsv(`${kind}-${todayWib()}.csv`, csv);
      setMessage({ text: `${label}: ${count} baris diunduh.`, failed: false });
    } catch (e: any) {
      setMessage({ text: `${label} gagal diunduh: ${orderSaveMessage(e)}`, failed: true });
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="space-y-3">
      <p className="text-sm text-[var(--mute)]">
        File CSV bisa dibuka di Excel atau Google Sheets. Data yang sudah dihapus tidak ikut. File ini memuat data pribadi, jadi simpan di tempat aman.
      </p>
      <ul className="card divide-y divide-[var(--line)]">
        {ITEMS.map((i) => (
          <li key={i.kind} className="p-4 flex flex-wrap items-center gap-3">
            <div className="flex-1 min-w-[12rem]">
              <p className="font-bold text-[var(--ink)]">{i.label}</p>
              <p className="text-sm text-[var(--mute)]">{i.hint}</p>
            </div>
            <button type="button" className="btn" disabled={busy !== null} onClick={() => run(i.kind, i.label)}>
              <Download size={16} />
              {busy === i.kind ? 'Menyiapkan...' : 'Unduh CSV'}
            </button>
          </li>
        ))}
      </ul>
      {message && <p role="status" className={`text-sm font-semibold ${message.failed ? 'text-[#991B1B]' : 'text-[var(--ink)]'}`}>{message.text}</p>}
    </div>
  );
}
