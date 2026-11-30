import { useState } from 'react';
import { Portal } from '../ui/Portal';
import { Chips, Field } from './formParts';
import { addTutorErrorMessage, duplicateWarning, validateNewTutor, type NewTutorErrors, type NewTutorForm } from '../../lib/addTutor';
import { addTutor, fetchTutorContacts } from '../../lib/api/addTutor';
import { askConfirm } from '../../lib/dialogs';
import { JENJANG_OPTIONS, SUBJECT_OPTIONS } from '../../lib/tutorApplication';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

const EMPTY: NewTutorForm = {
  name: '', price: '', whatsapp: '', email: '', university: '', gpa: '', payout: '', bio: '',
  subjects: [], jenjang: [], outsourced: false,
};

/** Dipasang hanya saat terbuka, supaya isian selalu mulai kosong. */
export function AddTutorModal({ isOpen, ...props }: Props) {
  return isOpen ? <AddTutorForm {...props} /> : null;
}

function AddTutorForm({ onClose, onSuccess }: Omit<Props, 'isOpen'>) {
  const [form, setForm] = useState<NewTutorForm>(EMPTY);
  const [fieldErrors, setFieldErrors] = useState<NewTutorErrors>({});
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const set = <K extends keyof NewTutorForm>(key: K, value: NewTutorForm[K]) => setForm((f) => ({ ...f, [key]: value }));
  const text = (key: 'name' | 'price' | 'whatsapp' | 'email' | 'university' | 'gpa' | 'payout' | 'bio') => ({
    value: form[key],
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => set(key, e.target.value),
  });

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const { errors, value } = validateNewTutor(form);
    setFieldErrors(errors);
    if (!value) {
      setError('Periksa isian yang bertanda merah.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const warning = duplicateWarning(await fetchTutorContacts(), value.full_name, value.whatsapp);
      if (warning && !(await askConfirm(`${warning}\n\nTetap tambahkan tutor baru?`))) return;
      await addTutor(value);
      (window as any).showToast('Tutor berhasil ditambahkan.', 'success');
      onSuccess();
      onClose();
    } catch (err: any) {
      setError(addTutorErrorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Portal>
      <div className="fixed inset-0 bg-black/40 z-50 flex items-start sm:items-center justify-center p-4 overflow-y-auto">
        <form onSubmit={submit} noValidate className="card w-full max-w-lg p-6 my-auto space-y-4">
          <h2 className="text-xl font-bold text-[var(--ink)]">Tambah Tutor</h2>

          <div className="grid sm:grid-cols-2 gap-3">
            <Field label="Nama *" error={fieldErrors.name}>
              <input {...text('name')} className="inp mt-1" />
            </Field>
            <Field label="Harga per sesi (Rp) *" error={fieldErrors.price}>
              <input inputMode="decimal" {...text('price')} className="inp mt-1" placeholder="75.000" />
            </Field>
            <Field label="WhatsApp *" error={fieldErrors.whatsapp}>
              <input inputMode="tel" {...text('whatsapp')} className="inp mt-1" placeholder="08xxxxxxxxxx" />
            </Field>
            <Field label="Email" error={fieldErrors.email}>
              <input type="text" inputMode="email" {...text('email')} className="inp mt-1" />
            </Field>
            <Field label="Kampus" error={fieldErrors.university}>
              <input {...text('university')} className="inp mt-1" />
            </Field>
            <Field label="IPK" error={fieldErrors.gpa}>
              <input inputMode="decimal" {...text('gpa')} className="inp mt-1" placeholder="3.75" />
            </Field>
          </div>
          <Field label="Rekening / e-wallet" error={fieldErrors.payout} hint="Contoh: BCA 1234567890 a.n. Nama, atau DANA 08xxxxxxxxxx">
            <input {...text('payout')} className="inp mt-1" />
          </Field>
          <div>
            <span className="text-xs font-semibold text-[var(--mute)]">Mata pelajaran</span>
            <div className="mt-1"><Chips options={SUBJECT_OPTIONS} value={form.subjects} onChange={(v) => set('subjects', v)} /></div>
          </div>
          <div>
            <span className="text-xs font-semibold text-[var(--mute)]">Jenjang diajar</span>
            <div className="mt-1"><Chips options={JENJANG_OPTIONS} value={form.jenjang} onChange={(v) => set('jenjang', v)} /></div>
          </div>
          <label className="flex items-center gap-2 text-sm font-semibold">
            <input type="checkbox" checked={form.outsourced} onChange={(e) => set('outsourced', e.target.checked)} />
            Tutor outsourcing
          </label>
          <Field label="Bio" error={fieldErrors.bio}>
            <textarea rows={2} {...text('bio')} className="inp mt-1" />
          </Field>

          <p className="text-xs text-[var(--mute)]">WhatsApp, email, dan rekening hanya bisa dilihat admin. Tutor langsung terverifikasi dan aktif, tanpa akun login.</p>

          {error && <p role="alert" className="text-sm text-[#991B1B]">{error}</p>}
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={onClose} className="px-4 py-2 font-bold text-[var(--mute)]">Batal</button>
            <button type="submit" disabled={saving} className="btn btn-p">{saving ? 'Menyimpan...' : 'Simpan'}</button>
          </div>
        </form>
      </div>
    </Portal>
  );
}
