import { useEffect, useState } from 'react';
import { fetchTemplates, saveTemplates } from '../../lib/api/settings';
import { orderSaveMessage } from '../../lib/orderInput';
import { DEFAULT_TEMPLATES, TEMPLATE_INFO, fillTemplate, validateTemplate, type TemplateKey, type WaTemplates } from '../../lib/waTemplates';

const KEYS = Object.keys(TEMPLATE_INFO) as TemplateKey[];

const SAMPLE: Record<string, string> = {
  buddy: 'Budi', fo: 'FO063', layanan: 'Paket Contoh', mapel: 'Kimia', sisa: 'Rp150.000', rekening: 'BCA 1234567890 a.n. Contoh',
  jadwal: 'Selasa, 1 Desember 2026 pukul 19:00 WIB', tutor: 'Tutor Contoh', link: 'https://meet.google.com/contoh',
};

export function TemplatesPanel() {
  const [templates, setTemplates] = useState<WaTemplates | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetchTemplates()
      .then(setTemplates)
      .catch((e) => setError(`Template tidak bisa dimuat: ${orderSaveMessage(e)}`));
  }, []);

  if (!templates) {
    return error ? <p role="alert" className="text-sm font-semibold text-[#991B1B]">{error}</p> : <p className="text-[var(--mute)]">Memuat template...</p>;
  }

  const problems = Object.fromEntries(KEYS.map((k) => [k, validateTemplate(k, templates[k])])) as Record<TemplateKey, string | null>;
  const set = (key: TemplateKey, value: string) => setTemplates({ ...templates, [key]: value });

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (KEYS.some((k) => problems[k])) {
      setError('Periksa pesan yang bertanda merah.');
      return;
    }
    setError(null);
    setSaving(true);
    try {
      await saveTemplates(templates!);
      (window as any).showToast('Template disimpan.', 'success');
    } catch (err: any) {
      setError(orderSaveMessage(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      {KEYS.map((key) => (
        <section key={key} className="card p-5 grid lg:grid-cols-2 gap-4">
          <div className="space-y-2">
            <div>
              <label htmlFor={`tpl-${key}`} className="block font-bold text-[var(--ink)]">{TEMPLATE_INFO[key].label}</label>
              <p className="text-sm text-[var(--mute)]">{TEMPLATE_INFO[key].hint}</p>
            </div>
            <textarea id={`tpl-${key}`} rows={6} className="inp" value={templates[key]} onChange={(e) => set(key, e.target.value)} />
            <p className="text-xs text-[var(--mute)]">Penanda yang bisa dipakai: {TEMPLATE_INFO[key].placeholders.map((p) => `{${p}}`).join(' ')}</p>
            {problems[key] && <p role="alert" className="text-sm font-semibold text-[#991B1B]">{problems[key]}</p>}
            <button type="button" className="btn !py-1.5 !px-3 text-xs disabled:opacity-50" disabled={templates[key] === DEFAULT_TEMPLATES[key]} onClick={() => set(key, DEFAULT_TEMPLATES[key])}>
              Kembalikan teks bawaan
            </button>
          </div>
          <div>
            <p className="text-xs font-semibold text-[var(--mute)] mb-1">Contoh hasilnya</p>
            <p className="bg-[var(--soft)] rounded-xl p-3 text-sm text-[var(--ink)] whitespace-pre-wrap break-words">{fillTemplate(templates[key], SAMPLE)}</p>
          </div>
        </section>
      ))}
      {error && <p role="alert" className="text-sm font-semibold text-[#991B1B]">{error}</p>}
      <button type="submit" className="btn btn-p" disabled={saving}>{saving ? 'Menyimpan...' : 'Simpan template'}</button>
    </form>
  );
}
