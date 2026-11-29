import { useEffect, useState } from 'react';
import { Field, FormDialog } from './FormBits';
import { fetchSuggestedMeetLink, insertOrderRow, updateSession, type TutorChoice } from '../../lib/api/orderAdmin';
import {
  emptySessionForm, orderSaveMessage, reschedulePatch, unpaidWarning, validateSessionForm,
  type Errors, type SessionForm,
} from '../../lib/orderInput';

interface Props {
  orderId: string;
  /** null = sesi baru. */
  session: any | null;
  /** Sisa sesi order di luar baris yang sedang diisi. */
  remaining: number;
  tutors: TutorChoice[];
  paymentStatus: string | null;
  onClose: () => void;
  onSaved: () => void;
}

function toForm(s: any | null): SessionForm {
  if (!s) return emptySessionForm();
  return {
    recipient: s.recipient, tutor_id: s.tutor_id ?? '', sessions_count: String(s.sessions_count),
    session_date: s.session_date ?? '', start_time: (s.start_time ?? '').slice(0, 5), tz: s.tz ?? 'WIB',
    duration_minutes: s.duration_minutes ? String(s.duration_minutes) : '', meet_link: s.meet_link ?? '',
    status: s.status, date_note: s.date_note ?? '', reschedule_note: s.reschedule_note ?? '',
  };
}

export function SessionModal({ orderId, session, remaining, tutors, paymentStatus, onClose, onSaved }: Props) {
  const [form, setForm] = useState<SessionForm>(() => toForm(session));
  const [errors, setErrors] = useState<Errors<SessionForm>>({});
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [suggested, setSuggested] = useState('');
  const isNew = !session;

  useEffect(() => {
    if (!isNew) return;
    let active = true;
    fetchSuggestedMeetLink(orderId)
      .then((link) => {
        if (!active || !link) return;
        setSuggested(link);
        setForm((f) => (f.meet_link ? f : { ...f, meet_link: link }));
      })
      // Saran link hanya bantuan: bila gagal dimuat, admin tetap bisa menempelnya sendiri.
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [orderId, isNew]);

  const set = (key: keyof SessionForm) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    setForm((f) => ({ ...f, [key]: e.target.value }));
  const warning = unpaidWarning(paymentStatus, form.status === 'terjadwal' && form.recipient === 'tutor');
  const moved = session
    ? 'reschedule_count' in reschedulePatch(session, { session_date: form.session_date || null, start_time: form.start_time || null })
    : false;

  async function submit() {
    const result = validateSessionForm(form, remaining);
    setErrors(result.errors);
    if (Object.keys(result.errors).length > 0) {
      setError('Periksa isian yang bertanda merah.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      if (session) {
        const value: Record<string, unknown> = {
          ...result.value,
          ...reschedulePatch(session, result.value as { session_date: string | null; start_time: string | null }),
        };
        // Sesi hangus yang dikembalikan ke tutor: persen tutor diisi ulang oleh database.
        if (session.recipient === 'kas' && form.recipient === 'tutor') value.tutor_pct = null;
        await updateSession(session.id, value);
      } else {
        await insertOrderRow('order_sessions', { ...result.value, order_id: orderId });
      }
      onSaved();
    } catch (e) {
      setError(orderSaveMessage(e as { code?: string; message?: string }));
      setSaving(false);
    }
  }

  return (
    <FormDialog title={session ? 'Ubah Sesi' : 'Tambah Sesi'} error={error} saving={saving} onClose={onClose} onSubmit={submit}>
      {warning && <p className="bg-[#FEF3C7] border border-[#FCD34D] rounded-xl p-3 text-sm text-[#92400E]">{warning}</p>}
      <div className="grid sm:grid-cols-2 gap-3">
        <Field label="Penerima">
          <select className="inp" value={form.recipient} onChange={set('recipient')}>
            <option value="tutor">Tutor</option>
            <option value="kas">Sesi hangus (kas)</option>
          </select>
        </Field>
        {form.recipient === 'tutor' && (
          <Field label="Tutor *" error={errors.tutor_id}>
            <select className="inp" value={form.tutor_id} onChange={set('tutor_id')}>
              <option value="">Pilih tutor</option>
              {tutors.map((t) => (
                <option key={t.id} value={t.id}>{t.full_name}</option>
              ))}
            </select>
          </Field>
        )}
        <Field label="Jumlah sesi *" error={errors.sessions_count}>
          <input className="inp" inputMode="numeric" value={form.sessions_count} onChange={set('sessions_count')} />
        </Field>
        <Field label="Status">
          <select className="inp" value={form.status} onChange={set('status')}>
            <option value="terjadwal">Terjadwal</option>
            <option value="selesai">Selesai</option>
            <option value="batal">Batal</option>
          </select>
        </Field>
        <Field label="Tanggal">
          <input className="inp" type="date" value={form.session_date} onChange={set('session_date')} />
        </Field>
        <Field label="Jam mulai">
          <input className="inp" type="time" value={form.start_time} onChange={set('start_time')} />
        </Field>
        <Field label="Zona waktu">
          <select className="inp" value={form.tz} onChange={set('tz')}>
            <option>WIB</option>
            <option>WITA</option>
            <option>WIT</option>
          </select>
        </Field>
        <Field label="Durasi (menit)" error={errors.duration_minutes}>
          <input className="inp" inputMode="numeric" value={form.duration_minutes} onChange={set('duration_minutes')} />
        </Field>
      </div>
      <Field label="Keterangan jadwal" hint="Bila tanggalnya belum pasti.">
        <input className="inp" value={form.date_note} onChange={set('date_note')} />
      </Field>
      <Field
        label="Link Google Meet"
        error={errors.meet_link}
        hint={
          suggested && form.meet_link === suggested
            ? 'Terisi dari sesi buddy ini sebelumnya. Boleh diganti.'
            : 'Link disiapkan admin untuk buddy ini.'
        }
      >
        <input className="inp" value={form.meet_link} onChange={set('meet_link')} placeholder="https://meet.google.com/..." />
      </Field>
      {moved && (
        <Field label="Alasan ubah jadwal" hint="Perubahan ini dihitung satu kali reschedule.">
          <input className="inp" value={form.reschedule_note} onChange={set('reschedule_note')} />
        </Field>
      )}
    </FormDialog>
  );
}
