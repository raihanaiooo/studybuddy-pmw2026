import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, Loader2, MessageCircle, Search } from 'lucide-react';
import { MoneyModal } from '../components/order/MoneyModal';
import { fetchPaymentData, type PaymentData } from '../lib/api/paymentAdmin';
import { fetchBusinessOrDefault, fetchTemplatesOrDefault } from '../lib/api/settings';
import { DEFAULT_TEMPLATES } from '../lib/waTemplates';
import { amountText, orderSaveMessage } from '../lib/orderInput';
import { formatRupiah, todayWib } from '../lib/orderView';
import { monthOptions, outstandingBills, paymentsInMonth, reminderUrl, searchRows, sumAmount, type Bill } from '../lib/payments';

type Tab = 'bills' | 'history';

const METHOD: Record<string, string> = { transfer: 'Transfer', qris: 'QRIS', tunai: 'Tunai', lainnya: 'Lainnya' };
const date = (iso: string) => new Date(`${iso.slice(0, 10)}T00:00:00`).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
const monthLabel = (ym: string) => new Date(`${ym}-01T00:00:00`).toLocaleDateString('id-ID', { month: 'long', year: 'numeric' });
const cell = 'px-4 py-3';

export function PaymentOverviewPage() {
  const [data, setData] = useState<PaymentData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>('bills');
  const [search, setSearch] = useState('');
  const [month, setMonth] = useState('all');
  const [paying, setPaying] = useState<Bill | null>(null);

  const [template, setTemplate] = useState(DEFAULT_TEMPLATES.tagihan);
  const [rekening, setRekening] = useState('');

  useEffect(() => {
    fetchTemplatesOrDefault().then((t) => setTemplate(t.tagihan));
    fetchBusinessOrDefault().then((b) => setRekening(b.rekening));
  }, []);

  const load = useCallback(() => {
    fetchPaymentData()
      .then((d) => {
        setData(d);
        setError(null);
      })
      .catch((e) => setError(orderSaveMessage(e)));
  }, []);

  useEffect(load, [load]);

  const bills = data ? outstandingBills(data.orders, data.extends_, data.payments) : [];
  const thisMonth = todayWib().slice(0, 7);
  const shownBills = searchRows(bills, search);
  const history = searchRows(paymentsInMonth(data?.payments ?? [], month), search);
  const tabs: Array<{ key: Tab; label: string }> = [
    { key: 'bills', label: `Belum lunas ${bills.length}` },
    { key: 'history', label: 'Riwayat' },
  ];

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-extrabold text-[var(--ink)]">Pembayaran</h1>
        <p className="text-sm text-[var(--mute)] mt-1">Tagihan yang belum lunas dan pembayaran yang sudah diterima.</p>
      </div>

      {error && (
        <div role="alert" className="bg-[#FEE2E2] border border-[#FCA5A5] text-[#991B1B] text-sm rounded-xl p-4 flex items-start gap-2">
          <AlertCircle size={18} className="shrink-0 mt-0.5" />
          <span>Pembayaran tidak bisa dimuat: {error}</span>
        </div>
      )}

      {!data && !error && (
        <div className="flex items-center gap-2 text-[var(--mute)] font-semibold py-10">
          <Loader2 className="animate-spin" size={18} /> Memuat pembayaran...
        </div>
      )}

      {data && (
        <>
          <dl className="grid sm:grid-cols-2 gap-3">
            <div className="card p-4">
              <dt className="text-sm text-[var(--mute)]">Belum diterima</dt>
              <dd className="text-2xl font-extrabold text-[var(--ink)]">{formatRupiah(sumAmount(bills.map((b) => b.remaining)))}</dd>
            </div>
            <div className="card p-4">
              <dt className="text-sm text-[var(--mute)]">Diterima bulan ini</dt>
              <dd className="text-2xl font-extrabold text-[var(--ink)]">
                {formatRupiah(sumAmount(paymentsInMonth(data.payments, thisMonth).map((p) => p.amount)))}
              </dd>
            </div>
          </dl>

          <div className="card p-4 flex flex-wrap items-center gap-3 justify-between">
            <div className="flex flex-wrap gap-2">
              {tabs.map((t) => (
                <button key={t.key} type="button" className="seg" aria-pressed={tab === t.key} onClick={() => setTab(t.key)}>
                  {t.label}
                </button>
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-3">
              {tab === 'history' && (
                <select className="inp !w-auto" aria-label="Bulan" value={month} onChange={(e) => setMonth(e.target.value)}>
                  <option value="all">Semua bulan</option>
                  {monthOptions(data.payments).map((m) => (
                    <option key={m} value={m}>{monthLabel(m)}</option>
                  ))}
                </select>
              )}
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--mute)] pointer-events-none" size={18} />
                <input className="inp !pl-10" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Cari nama atau nomor FO..." aria-label="Cari" />
              </div>
            </div>
          </div>

          {tab === 'bills' ? (
            shownBills.length === 0 ? (
              <div className="card p-8 text-center text-[var(--mute)]">{search ? 'Tidak ada yang cocok.' : 'Semua order sudah lunas.'}</div>
            ) : (
              <div className="card overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr>{['Order', 'Buddy', 'Tagihan', 'Dibayar', 'Sisa', 'Aksi'].map((h) => <th key={h} className={`${cell} text-left`}>{h}</th>)}</tr>
                  </thead>
                  <tbody>
                    {shownBills.map((b) => {
                      const url = reminderUrl(b, template, rekening);
                      return (
                        <tr key={b.id} className="border-t border-[var(--line)]">
                          <td className={`${cell} whitespace-nowrap`}>
                            <Link to={`/order/${b.id}`} className="font-bold text-[var(--blue)] hover:underline">{b.form_no}</Link>
                            <span className="block text-xs text-[var(--mute)]">{date(b.ordered_at)}</span>
                          </td>
                          <td className={cell}>
                            <b className="text-[var(--ink)]">{b.buddy_name}</b>
                            <span className="block text-xs text-[var(--mute)]">{b.service_name}</span>
                          </td>
                          <td className={cell}>{formatRupiah(b.billed)}</td>
                          <td className={cell}>{formatRupiah(b.paid)}</td>
                          <td className={`${cell} font-bold text-[var(--ink)]`}>{formatRupiah(b.remaining)}</td>
                          <td className={`${cell} whitespace-nowrap`}>
                            <div className="flex items-center gap-2">
                              <button type="button" className="btn btn-p !py-1.5 !px-3 text-xs" onClick={() => setPaying(b)}>Catat</button>
                              {url ? (
                                <a href={url} target="_blank" rel="noreferrer" className="btn !py-1.5 !px-2.5 text-xs">
                                  <MessageCircle size={14} /> Ingatkan
                                </a>
                              ) : (
                                <span className="text-xs text-[var(--mute)]">Tanpa nomor WA</span>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )
          ) : history.length === 0 ? (
            <div className="card p-8 text-center text-[var(--mute)]">Tidak ada pembayaran yang cocok.</div>
          ) : (
            <div className="space-y-2">
              <p className="text-sm text-[var(--mute)]">
                {history.length} pembayaran, total <strong>{formatRupiah(sumAmount(history.map((p) => p.amount)))}</strong>. Salah catat diperbaiki dari halaman detail order.
              </p>
              <div className="card overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr>{['Tanggal', 'Order', 'Buddy', 'Cara bayar', 'Nominal', 'Catatan'].map((h) => <th key={h} className={`${cell} text-left`}>{h}</th>)}</tr>
                  </thead>
                  <tbody>
                    {history.map((p) => (
                      <tr key={p.id} className="border-t border-[var(--line)]">
                        <td className={`${cell} whitespace-nowrap`}>{date(p.paid_at)}</td>
                        <td className={cell}>
                          <Link to={`/order/${p.order_id}`} className="font-bold text-[var(--blue)] hover:underline">{p.form_no}</Link>
                        </td>
                        <td className={cell}>{p.buddy_name}</td>
                        <td className={cell}>{METHOD[p.method] ?? p.method}</td>
                        <td className={`${cell} font-bold text-[var(--ink)]`}>{formatRupiah(p.amount)}</td>
                        <td className={`${cell} text-[var(--mute)]`}>{p.note || '-'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      )}

      {paying && (
        <MoneyModal
          type="payment"
          orderId={paying.id}
          suggested={amountText(paying.remaining)}
          tutors={[]}
          onClose={() => setPaying(null)}
          onSaved={() => {
            setPaying(null);
            load();
          }}
        />
      )}
    </div>
  );
}
