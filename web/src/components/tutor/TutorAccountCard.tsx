import { useEffect, useState } from 'react';
import { Copy, KeyRound, MessageCircle } from 'lucide-react';
import { fetchAvailability, inviteTutor } from '../../lib/api/availability';
import { availabilityState, DAY_NAMES, type Availability } from '../../lib/availability';
import { inviteLink, inviteMessage } from '../../lib/inviteMessage';
import { SUBJECT_OPTIONS } from '../../lib/tutorApplication';
import { waLink } from '../../lib/waTemplates';

const longDate = (iso: string) => new Date(iso).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
const subjectLabel = (value: string) => SUBJECT_OPTIONS.find((o) => o.value === value)?.label ?? value;

interface Props {
  tutorId: string;
  name: string;
  whatsapp: string | null;
  hasAccount: boolean;
  onInvited: () => void;
}

export function TutorAccountCard({ tutorId, name, whatsapp, hasAccount, onInvited }: Props) {
  const [data, setData] = useState<{ availability: Availability; confirmedAt: string | null } | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [token, setToken] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    fetchAvailability(tutorId).then(setData).catch(() => setLoadFailed(true));
  }, [tutorId]);

  async function invite() {
    setBusy(true);
    setError(null);
    try {
      setToken(await inviteTutor(tutorId));
      onInvited();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(inviteLink(window.location.origin, token!));
      (window as any).showToast('Tautan disalin.', 'success');
    } catch {
      setError('Tautan tidak bisa disalin otomatis.');
    }
  }

  const wa = token ? waLink(whatsapp, inviteMessage(name, window.location.origin, token)) : null;
  const state = data ? availabilityState(data.confirmedAt, new Date()) : null;

  return (
    <div className="card p-5 space-y-3 text-sm">
      <h2 className="font-bold text-[var(--ink)] flex items-center gap-2">
        <KeyRound size={18} className="text-[var(--blue)]" />
        Akun Web &amp; Jam Kosong
      </h2>
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" className="btn" disabled={busy} onClick={invite}>
          {busy ? 'Membuat tautan...' : hasAccount ? 'Kirim ulang tautan' : 'Undang ke web'}
        </button>
        {/* tombol WA terpisah: membuka tab setelah menunggu server akan diblokir peramban */}
        {wa && (
          <a className="btn btn-p" href={wa} target="_blank" rel="noopener noreferrer">
            <MessageCircle size={16} /> Kirim lewat WA
          </a>
        )}
        {token && (
          <button type="button" className="btn" onClick={copy}>
            <Copy size={16} /> Salin tautan
          </button>
        )}
      </div>
      {token && !wa && <p className="text-[var(--mute)]">Nomor WhatsApp belum diisi; salin tautannya.</p>}
      {error && <p role="alert" className="font-semibold text-[#991B1B]">{error}</p>}

      {loadFailed && <p className="text-[var(--mute)]">Jam kosong belum bisa dimuat.</p>}
      {data && (
        <>
          <p className={state === 'aktif' ? 'text-[var(--mute)]' : 'font-semibold text-[#92400E]'}>
            {state === 'kosong' ? 'Jam kosong: Belum diisi.' : `Dikonfirmasi ${longDate(data.confirmedAt!)}${state === 'basi' ? ' (basi, lebih dari 14 hari)' : ''}.`}
          </p>
          {state !== 'kosong' && (
            <dl className="space-y-1 text-[var(--ink)]">
              <div>Mapel: {data.availability.subjects.map(subjectLabel).join(', ') || '-'}</div>
              {DAY_NAMES.map((day, i) => {
                const slots = data.availability.weekly.filter((s) => s.weekday === i + 1);
                return slots.length ? <div key={day}>{day}: {slots.map((s) => `${s.start}–${s.end}`).join(', ')} {data.availability.tz}</div> : null;
              })}
              {data.availability.dates.map((d) => (
                <div key={`${d.date}-${d.start ?? ''}`}>{longDate(`${d.date}T00:00:00`)}: {d.kind === 'libur' ? 'libur' : `tambahan ${d.start}–${d.end}`}</div>
              ))}
            </dl>
          )}
        </>
      )}
    </div>
  );
}
