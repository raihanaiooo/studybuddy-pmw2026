import { Plus, Trash2 } from 'lucide-react';
import { DAY_NAMES, type WeeklySlot } from '../../lib/availability';

export function WeeklySlotsEditor({ value, onChange }: { value: WeeklySlot[]; onChange: (v: WeeklySlot[]) => void }) {
  const set = (index: number, patch: Partial<WeeklySlot>) => onChange(value.map((s, i) => (i === index ? { ...s, ...patch } : s)));
  return (
    <ul className="divide-y divide-[var(--line)]">
      {DAY_NAMES.map((name, d) => {
        const day = d + 1;
        const slots = value.map((slot, index) => ({ slot, index })).filter((s) => s.slot.weekday === day);
        return (
          <li key={name} className="py-3 space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-bold text-[var(--ink)]">{name}</span>
              <button type="button" className="btn !py-1.5 !px-3 text-xs" onClick={() => onChange([...value, { weekday: day, start: '', end: '' }])}>
                <Plus size={14} /> Tambah jam
              </button>
            </div>
            {slots.map(({ slot, index }) => (
              <div key={index} className="flex items-center gap-2">
                <input type="time" aria-label={`${name} jam mulai`} className="inp min-w-0" value={slot.start} onChange={(e) => set(index, { start: e.target.value })} />
                <span className="text-[var(--mute)]">sampai</span>
                <input type="time" aria-label={`${name} jam selesai`} className="inp min-w-0" value={slot.end} onChange={(e) => set(index, { end: e.target.value })} />
                <button type="button" className="btn !p-2 shrink-0" aria-label={`Hapus jam ${name}`} onClick={() => onChange(value.filter((_, i) => i !== index))}>
                  <Trash2 size={16} />
                </button>
              </div>
            ))}
          </li>
        );
      })}
    </ul>
  );
}
