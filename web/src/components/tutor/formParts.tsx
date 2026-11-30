/** Potongan form yang dipakai Edit Tutor dan Tambah Tutor. */
export function Chips({ options, value, onChange }: { options: ReadonlyArray<{ value: string; label: string }>; value: string[]; onChange: (v: string[]) => void }) {
  // nilai lama yang tidak ada di pilihan tetap ditampilkan agar tidak hilang diam-diam
  const extra = value.filter((v) => !options.some((o) => o.value === v)).map((v) => ({ value: v, label: v }));
  return (
    <div className="flex flex-wrap gap-2">
      {[...options, ...extra].map((o) => {
        const on = value.includes(o.value);
        return (
          <button
            key={o.value}
            type="button"
            aria-pressed={on}
            onClick={() => onChange(on ? value.filter((v) => v !== o.value) : [...value, o.value])}
            className={`px-3 py-1.5 rounded-full text-sm font-semibold border transition-colors ${
              on ? 'bg-[var(--blue)] border-[var(--blue)] text-white' : 'bg-white border-[var(--line)] text-[var(--mute)] hover:bg-[var(--soft)]'
            }`}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

export function Field({ label, hint, error, children }: { label: string; hint?: string; error?: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="text-xs font-semibold text-[var(--mute)]">{label}</span>
      {children}
      {error ? <span role="alert" className="block text-xs text-[#991B1B] font-semibold mt-1">{error}</span> : hint && <span className="block text-xs text-[var(--mute)] mt-1">{hint}</span>}
    </label>
  );
}
