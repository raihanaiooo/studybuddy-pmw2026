import { useEffect, useState } from 'react';
import { Field, FormDialog } from './FormBits';
import { createOrder, markLeadDone, updateOrder } from '../../lib/api/orderAdmin';
import { fetchPackages } from '../../lib/api/packages';
import {
  applyPackage, categoryChoices, joinSubjects, ORDER_SUBJECTS, orderSaveMessage, orderUpdateValue, splitSubjects, validateOrderForm,
  type Errors, type OrderForm, type OrderRecord, type PackageChoice,
} from '../../lib/orderInput';

interface Props {
  initial: OrderForm;
  /** Diisi saat mengubah order yang sudah ada. */
  editing?: { id: string; record: OrderRecord; allocated: number };
  onClose: () => void;
  onSaved: (id: string) => void;
}

export function OrderEditorModal({ initial, editing, onClose, onSaved }: Props) {
  const [form, setForm] = useState<OrderForm>(initial);
  const [packages, setPackages] = useState<PackageChoice[]>([]);
  const [errors, setErrors] = useState<Errors<OrderForm>>({});
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [chosen, setChosen] = useState(() => splitSubjects(initial.subject).chosen);
  const [other, setOther] = useState(() => splitSubjects(initial.subject).other);

  function setSubjects(nextChosen: string[], nextOther: string) {
    setChosen(nextChosen);
    setOther(nextOther);
    setForm((f) => ({ ...f, subject: joinSubjects(nextChosen, nextOther) }));
  }

  useEffect(() => {
    // Tanpa daftar paket form tetap bisa diisi manual.
    fetchPackages()
      .then((p) => setPackages(p as unknown as PackageChoice[]))
      .catch(() => setPackages([]));
  }, []);

  const set = (key: keyof OrderForm) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
    setForm((f) => ({ ...f, [key]: e.target.value }));
  const input = (key: keyof OrderForm, props: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <input className="inp" value={(form[key] as string | null) ?? ''} onChange={set(key)} {...props} />
  );

  async function submit() {
    const result = validateOrderForm(form, editing?.allocated ?? 0);
    setErrors(result.errors);
    if (Object.keys(result.errors).length > 0) {
      setError('Periksa isian yang bertanda merah.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      if (editing) {
        await updateOrder(editing.id, orderUpdateValue(result.value, editing.record));
        onSaved(editing.id);
      } else {
        const id = await createOrder(result.value);
        // Order sudah tersimpan; gagal menandai calon pelanggan tidak boleh membuat order dibuat dua kali.
        if (form.lead_id) await markLeadDone(form.lead_id).catch(() => undefined);
        onSaved(id);
      }
    } catch (e) {
      setError(orderSaveMessage(e as { code?: string; message?: string }));
      setSaving(false);
    }
  }

  return (
    <FormDialog title={editing ? `Ubah Order ${editing.record.form_no}` : 'Tambah Order'} error={error} saving={saving} onClose={onClose} onSubmit={submit}>
      {packages.length > 0 && (
        <Field label="Ambil dari Layanan & Harga" hint="Mengisi layanan, jumlah sesi, dan harga. Masih bisa diubah.">
          <select
            className="inp"
            value={form.package_id ?? ''}
            onChange={(e) => {
              const pkg = packages.find((p) => p.id === e.target.value);
              setForm((f) => (pkg ? applyPackage(f, pkg) : { ...f, package_id: null }));
            }}
          >
            <option value="">Isi manual</option>
            {packages.map((p) => (
              <option key={p.id} value={p.id}>{p.package_name}</option>
            ))}
          </select>
        </Field>
      )}

      <div className="grid sm:grid-cols-2 gap-3">
        <Field label="Nama buddy *" error={errors.buddy_name}>{input('buddy_name')}</Field>
        <Field label="WhatsApp" error={errors.whatsapp}>{input('whatsapp', { inputMode: 'tel', placeholder: '08xxxxxxxxxx' })}</Field>
        <Field label="Umur" error={errors.age}>{input('age', { inputMode: 'numeric' })}</Field>
        <Field label="Kelas / jenjang">{input('grade')}</Field>
      </div>
      <Field label="Asal sekolah / kampus">{input('school')}</Field>

      <div className="grid sm:grid-cols-2 gap-3 pt-3 border-t border-[var(--line)]">
        <Field label="Nama layanan *" error={errors.service_name}>{input('service_name')}</Field>
        <Field label="Kategori">
          <select className="inp" value={form.service_category} onChange={set('service_category')}>
            <option value="">Pilih kategori</option>
            {categoryChoices(form.service_category).map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
        </Field>
        <Field label="Jenis" hint="Paket: tutor digaji setelah semua sesi selesai.">
          <select className="inp" value={form.kind} onChange={set('kind')}>
            <option value="paket">Paket</option>
            <option value="lepas">Lepas</option>
          </select>
        </Field>
        <Field label="Jumlah sesi *" error={errors.sessions_total}>{input('sessions_total', { inputMode: 'numeric' })}</Field>
        <Field label="Total harga (Rp) *" error={errors.total_price}>{input('total_price', { inputMode: 'decimal', placeholder: '150.000' })}</Field>
      </div>

      <fieldset>
        <legend className="text-xs font-semibold text-[var(--mute)]">Mata pelajaran (boleh lebih dari satu)</legend>
        <div className="flex flex-wrap gap-2 mt-2">
          {ORDER_SUBJECTS.map((s) => {
            const on = chosen.includes(s);
            return (
              <button
                key={s}
                type="button"
                aria-pressed={on}
                onClick={() => setSubjects(on ? chosen.filter((c) => c !== s) : [...chosen, s], other)}
                className={`px-3 py-1.5 rounded-full text-sm font-semibold border transition-colors ${
                  on ? 'bg-[var(--blue)] border-[var(--blue)] text-white' : 'bg-white border-[var(--line)] text-[var(--mute)] hover:bg-[var(--soft)]'
                }`}
              >
                {s}
              </button>
            );
          })}
        </div>
        <div className="mt-3">
          <Field label="Lainnya / mata kuliah" hint="Isi hanya bila tidak ada di pilihan.">
            <input className="inp" value={other} onChange={(e) => setSubjects(chosen, e.target.value)} />
          </Field>
        </div>
      </fieldset>

      <div className="grid sm:grid-cols-2 gap-3 pt-3 border-t border-[var(--line)]">
        <Field label="Tanggal order" error={errors.ordered_at}>{input('ordered_at', { type: 'date' })}</Field>
        <Field label="Nomor FO" error={errors.form_no} hint={editing ? undefined : 'Kosongkan agar terisi otomatis.'}>{input('form_no', { placeholder: 'FO063' })}</Field>
        <Field label="Berlaku sampai" hint="Kosong: mengikuti masa berlaku paket.">{input('valid_until', { type: 'date' })}</Field>
        <Field label="Kuota reschedule" error={errors.reschedule_quota} hint="Kosong: mengikuti paket, atau 0.">{input('reschedule_quota', { inputMode: 'numeric' })}</Field>
      </div>
      <Field label="Catatan">
        <textarea rows={2} className="inp" value={form.notes} onChange={set('notes')} />
      </Field>
    </FormDialog>
  );
}
