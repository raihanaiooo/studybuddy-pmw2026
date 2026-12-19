import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { LogOut } from 'lucide-react';
import { Logo } from '../../components/ui/Logo';
import { Chips } from '../../components/tutor/formParts';
import { DateSlotsEditor } from '../../components/tutor-portal/DateSlotsEditor';
import { WeeklySlotsEditor } from '../../components/tutor-portal/WeeklySlotsEditor';
import { fetchAvailability, fetchMyTutor, saveAvailability } from '../../lib/api/availability';
import { availabilityErrorMessage, availabilityState, validateAvailability, type Availability, type Tz } from '../../lib/availability';
import { todayWib } from '../../lib/orderView';
import { supabase } from '../../lib/supabase';
import { SUBJECT_OPTIONS } from '../../lib/tutorApplication';

const longDate = (iso: string) => new Date(iso).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });

export function TutorHomePage() {
  const navigate = useNavigate();
  const [name, setName] = useState<string | null>(null);
  const [form, setForm] = useState<Availability | null>(null);
  const [confirmedAt, setConfirmedAt] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const today = todayWib();

  useEffect(() => {
    (async () => {
      const tutor = await fetchMyTutor();
      if (!tutor) {
        setProblem('Akun ini belum terhubung ke data tutor. Hubungi admin.');
        return;
      }
      const data = await fetchAvailability(tutor.id);
      setName(tutor.full_name);
      setForm(data.availability);
      setConfirmedAt(data.confirmedAt);
    })().catch(() => setProblem('Data tidak bisa dimuat. Muat ulang halaman.'));
  }, []);

  async function logout() {
    await supabase.auth.signOut();
    navigate('/login', { replace: true });
  }

  async function save() {
    const invalid = validateAvailability(form!, today);
    if (invalid) {
      setError(invalid);
      return;
    }
    setError(null);
    setSaving(true);
    try {
      setConfirmedAt(await saveAvailability(form!));
      (window as any).showToast('Jam kosong tersimpan.', 'success');
    } catch (e) {
      setError(availabilityErrorMessage((e as { message?: string }).message ?? ''));
    } finally {
      setSaving(false);
    }
  }

  const state = availabilityState(confirmedAt, new Date());
  const patch = (p: Partial<Availability>) => setForm((f) => ({ ...f!, ...p }));

  return (
    <div className="min-h-screen bg-[var(--bg)]">
      <header className="border-b border-[var(--line)] bg-[var(--card)]">
        <div className="max-w-xl mx-auto px-4 h-14 flex items-center justify-between">
          <Logo size={28} />
          <button type="button" className="btn !py-1.5 !px-3 text-xs" onClick={logout}>
            <LogOut size={14} /> Keluar
          </button>
        </div>
      </header>
      <main className="max-w-xl mx-auto px-4 py-6 space-y-4">
        {problem && <p role="alert" className="card p-5 text-[var(--ink)] font-semibold">{problem}</p>}
        {!problem && !form && <p className="text-[var(--mute)]">Memuat...</p>}
        {form && (
          <>
            <div>
              <h1 className="text-2xl font-extrabold text-[var(--ink)]">Halo, {name}</h1>
              <p className={`text-sm font-semibold ${state === 'aktif' ? 'text-[var(--mute)]' : 'text-[#92400E]'}`}>
                {state === 'kosong' ? 'Jam kosong belum diisi.' : state === 'basi' ? 'Perlu dikonfirmasi ulang: periksa lalu tekan Simpan.' : `Terakhir dikonfirmasi ${longDate(confirmedAt!)}.`}
              </p>
            </div>
            <section className="card p-4 space-y-2">
              <h2 className="font-bold text-[var(--ink)]">Mapel yang sanggup diajar</h2>
              <Chips options={SUBJECT_OPTIONS} value={form.subjects} onChange={(subjects) => patch({ subjects })} />
            </section>
            <section className="card p-4 space-y-2">
              <h2 className="font-bold text-[var(--ink)]">Jam kosong tiap minggu</h2>
              <label className="block text-xs font-semibold text-[var(--mute)]">
                Zona waktu
                <select className="inp mt-1" value={form.tz} onChange={(e) => patch({ tz: e.target.value as Tz })}>
                  <option>WIB</option>
                  <option>WITA</option>
                  <option>WIT</option>
                </select>
              </label>
              <WeeklySlotsEditor value={form.weekly} onChange={(weekly) => patch({ weekly })} />
            </section>
            <section className="card p-4 space-y-3">
              <div>
                <h2 className="font-bold text-[var(--ink)]">Tanggal khusus</h2>
                <p className="text-sm text-[var(--mute)]">Libur di tanggal tertentu, atau jam tambahan di luar jadwal mingguan.</p>
              </div>
              <DateSlotsEditor value={form.dates} today={today} onChange={(dates) => patch({ dates })} />
            </section>
            {error && <p role="alert" className="text-sm font-semibold text-[#991B1B]">{error}</p>}
            <button type="button" className="btn btn-p w-full justify-center py-3" disabled={saving} onClick={save}>
              {saving ? 'Menyimpan...' : 'Simpan dan konfirmasi'}
            </button>
          </>
        )}
      </main>
    </div>
  );
}
