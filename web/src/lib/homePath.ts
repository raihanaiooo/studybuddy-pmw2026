/** Halaman awal menurut peran; null berarti peran itu tidak punya akses web. */
export function homePath(role: string): '/dashboard' | '/tutor' | null {
  if (role === 'admin') return '/dashboard';
  return role === 'tutor' ? '/tutor' : null;
}
