import { useEffect, useState } from 'react';
import { fetchTutorPct, saveTutorPct } from '../../lib/api/settings';
import { askConfirm } from '../../lib/dialogs';
import { orderSaveMessage } from '../../lib/orderInput';
import { validateTutorPct } from '../../lib/settings';

export function RulesPanel() {
  const [saved, setSaved] = useState<number | null>(null);
  const [text, setText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetchTutorPct()
      .then((v) => {
        setSaved(v);
        setText(String(v));
      })
      .catch((e) => setError(`Aturan tidak bisa dimuat: ${orderSaveMessage(e)}`));
  }, []);

  const parsed = validateTutorPct(text);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (parsed.value === undefined) {
      setError(parsed.error ?? null);
      return;
    }
    setError(null);
    const ok = await askConfirm(
      `Bagian tutor menjadi ${parsed.value}% dan tim inti ${Math.round((100 - parsed.value) * 100) / 100}%.\n\nHanya berlaku untuk sesi yang ditambahkan setelah ini. Sesi lama tidak berubah.`
    );
    if (!ok) return;
    setSaving(true);
    try {
      await saveTutorPct(parsed.value);
      setSaved(parsed.value);
      (window as any).showToast('Aturan disimpan.', 'success');
    } catch (err: any) {
      setError(orderSaveMessage(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={submit} noValidate className="card p-5 space-y-3 max-w-md">
      <div>
        <label htmlFor="tutor-pct" className="block font-bold text-[var(--ink)]">Bagian tutor (%)</label>
        <p className="text-sm text-[var(--mute)]">Sisanya masuk ke tim inti. Persen disalin ke tiap sesi saat ditambahkan.</p>
      </div>
      <div className="flex gap-2">
        <input id="tutor-pct" className="inp !w-32" inputMode="decimal" value={text} onChange={(e) => setText(e.target.value)} disabled={saved === null} />
        <button type="submit" className="btn btn-p" disabled={saved === null || saving || parsed.value === saved}>
          {saving ? 'Menyimpan...' : 'Simpan'}
        </button>
      </div>
      {error && <p role="alert" className="text-sm font-semibold text-[#991B1B]">{error}</p>}
    </form>
  );
}
