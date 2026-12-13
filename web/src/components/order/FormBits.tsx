import type { ReactNode } from 'react';
import { Portal } from '../ui/Portal';

export function Field({ label, hint, error, children }: { label: string; hint?: string; error?: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="text-xs font-semibold text-[var(--mute)]">{label}</span>
      <span className="block mt-1">{children}</span>
      {error ? <span role="alert" className="block text-xs text-[#991B1B] font-semibold mt-1">{error}</span> : hint && <span className="block text-xs text-[var(--mute)] mt-1">{hint}</span>}
    </label>
  );
}

interface FormDialogProps {
  title: string;
  error: string | null;
  saving: boolean;
  onClose: () => void;
  onSubmit: () => void;
  children: ReactNode;
}

export function FormDialog({ title, error, saving, onClose, onSubmit, children }: FormDialogProps) {
  return (
    <Portal>
      <div className="fixed inset-0 bg-black/40 z-50 flex items-start sm:items-center justify-center p-4 overflow-y-auto">
        <form
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            onSubmit();
          }}
          className="card w-full max-w-lg p-6 my-auto space-y-4"
        >
          <h2 className="text-xl font-bold text-[var(--ink)]">{title}</h2>
          {children}
          {error && <p role="alert" className="text-sm text-[#991B1B]">{error}</p>}
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={onClose} disabled={saving} className="px-4 py-2 font-bold text-[var(--mute)]">Batal</button>
            <button type="submit" disabled={saving} className="btn btn-p">{saving ? 'Menyimpan...' : 'Simpan'}</button>
          </div>
        </form>
      </div>
    </Portal>
  );
}
