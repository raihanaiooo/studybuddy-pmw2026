import { Plus, Trash2 } from 'lucide-react';
import { addDays, type DateSlot } from '../../lib/availability';

export function DateSlotsEditor({ value, today, onChange }: { value: DateSlot[]; today: string; onChange: (v: DateSlot[]) => void }) {
  const set = (index: number, patch: Partial<DateSlot>) => onChange(value.map((s, i) => (i === index ? { ...s, ...patch } : s)));
  return (
    <div className="space-y-3">
      {value.map((slot, index) => (
        <div key={index} className="border border-[var(--line)] rounded-xl p-3 space-y-2">
          <div className="flex gap-2">
            <input type="date" aria-label="Tanggal" className="inp min-w-0" min={today} max={addDays(today, 90)} value={slot.date} onChange={(e) => set(index, { date: e.target.value })} />
            <select aria-label="Jenis" className="inp min-w-0" value={slot.kind} onChange={(e) => set(index, { kind: e.target.value as DateSlot['kind'], start: undefined, end: undefined })}>
              <option value="libur">Libur</option>
              <option value="tambah">Jam tambahan</option>
            </select>
            <button type="button" className="btn !p-2 shrink-0" aria-label="Hapus tanggal" onClick={() => onChange(value.filter((_, i) => i !== index))}>
              <Trash2 size={16} />
            </button>
          </div>
          {slot.kind === 'tambah' && (
            <div className="flex items-center gap-2">
              <input type="time" aria-label="Jam mulai" className="inp min-w-0" value={slot.start ?? ''} onChange={(e) => set(index, { start: e.target.value })} />
              <span className="text-[var(--mute)]">sampai</span>
              <input type="time" aria-label="Jam selesai" className="inp min-w-0" value={slot.end ?? ''} onChange={(e) => set(index, { end: e.target.value })} />
            </div>
          )}
        </div>
      ))}
      <button type="button" className="btn !py-1.5 !px-3 text-xs" onClick={() => onChange([...value, { date: '', kind: 'libur' }])}>
        <Plus size={14} /> Tambah tanggal
      </button>
    </div>
  );
}
