import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Logo } from '../../components/ui/Logo';
import { supabase } from '../../lib/supabase';

const EXPIRED = 'Tautan sudah tidak berlaku. Minta tautan baru ke admin.';

export function SetPasswordPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const token = params.get('token_hash');
  const [verified, setVerified] = useState(false);
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(token ? null : EXPIRED);
  const [busy, setBusy] = useState(false);

  // token baru dipakai saat tombol ditekan, supaya pratinjau tautan di WA tidak menghanguskannya
  async function start() {
    setBusy(true);
    const { error } = await supabase.auth.verifyOtp({ token_hash: token!, type: 'recovery' });
    setBusy(false);
    if (error) setError(EXPIRED);
    else setVerified(true);
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (password.length < 8) {
      setError('Password minimal 8 huruf.');
      return;
    }
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (error) setError('Password belum bisa disimpan: ' + error.message);
    else navigate('/tutor', { replace: true });
  }

  return (
    <main className="min-h-screen grid place-items-center bg-[var(--bg)] p-5">
      <div className="card p-6 w-full max-w-sm space-y-4">
        <Logo size={36} />
        <h1 className="text-xl font-extrabold text-[var(--ink)]">Buat password akun tutor</h1>
        {error && <p role="alert" className="text-sm font-semibold text-[#991B1B]">{error}</p>}
        {token && !verified && error !== EXPIRED && (
          <button type="button" className="btn btn-p w-full justify-center py-3" disabled={busy} onClick={start}>
            {busy ? 'Memeriksa...' : 'Lanjutkan'}
          </button>
        )}
        {verified && (
          <form onSubmit={submit} noValidate className="space-y-3">
            <label className="block text-sm font-bold text-[var(--ink)]">
              Password baru (minimal 8 huruf)
              <input type="password" autoComplete="new-password" className="inp mt-1" value={password} onChange={(e) => setPassword(e.target.value)} />
            </label>
            <button type="submit" className="btn btn-p w-full justify-center py-3" disabled={busy}>
              {busy ? 'Menyimpan...' : 'Simpan dan masuk'}
            </button>
          </form>
        )}
      </div>
    </main>
  );
}
