import { useEffect, useState } from 'react';
import { fetchBusiness, saveBusiness } from '../../lib/api/settings';
import { validateBusiness, type Business } from '../../lib/business';
import { orderSaveMessage } from '../../lib/orderInput';

const FIELDS: Array<{ key: keyof Business; label: string; hint: string; rows?: number }> = [
  { key: 'admin_wa', label: 'Nomor WA admin', hint: 'Tujuan tombol WA di form order dan tampil di footer.' },
  { key: 'email', label: 'Email', hint: 'Tampil di footer.' },
  { key: 'hours', label: 'Jam layanan', hint: 'Tampil di footer.' },
  { key: 'rekening', label: 'Rekening pembayaran', hint: 'Boleh kosong. Pakai {rekening} di template pesan tagihan.' },
  { key: 'slip_signer', label: 'Penanda tangan slip', hint: 'Nama di bawah "Mengetahui" pada slip gaji.' },
  { key: 'slip_note', label: 'Keterangan di bawah slip', hint: 'Satu baris menjadi satu poin.', rows: 3 },
];

export function BusinessPanel() {
  const [form, setForm] = useState<Business | null>(null);
  const [errors, setErrors] = useState<Partial<Record<keyof Business, string>>>({});
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetchBusiness()
      .then(setForm)
      .catch((e) => setError(`Info bisnis tidak bisa dimuat: ${orderSaveMessage(e)}`));
  }, []);

  if (!form) {
    return error ? <p role="alert" className="text-sm font-semibold text-[#991B1B]">{error}</p> : <p className="text-[var(--mute)]">Memuat info bisnis...</p>;
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const result = validateBusiness(form!);
    setErrors(result.errors ?? {});
    setError(null);
    if (!result.value) return;
    setSaving(true);
    try {
      await saveBusiness(result.value);
      setForm(result.value);
      (window as any).showToast('Info bisnis disimpan.', 'success');
    } catch (err: any) {
      setError(orderSaveMessage(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={submit} noValidate className="card p-5 space-y-4 max-w-xl">
      {FIELDS.map(({ key, label, hint, rows }) => {
        const props = {
          id: `biz-${key}`,
          className: 'inp mt-1',
          value: form[key],
          onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setForm({ ...form, [key]: e.target.value }),
        };
        return (
          <div key={key}>
            <label htmlFor={props.id} className="block font-bold text-[var(--ink)]">{label}</label>
            <p className="text-sm text-[var(--mute)]">{hint}</p>
            {rows ? <textarea rows={rows} {...props} /> : <input {...props} />}
            {errors[key] && <p role="alert" className="text-sm font-semibold text-[#991B1B] mt-1">{errors[key]}</p>}
          </div>
        );
      })}
      {error && <p role="alert" className="text-sm font-semibold text-[#991B1B]">{error}</p>}
      <button type="submit" className="btn btn-p" disabled={saving}>{saving ? 'Menyimpan...' : 'Simpan'}</button>
    </form>
  );
}
