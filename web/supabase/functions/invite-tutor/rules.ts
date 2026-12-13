export type InviteDecision = { action: 'create' } | { action: 'reset'; userId: string } | { error: string };

export interface InviteInput {
  tutor: { user_id: string | null; verification_status: string; account_status: string } | null;
  email: string | null;
  /** Akun tutor.user_id bila terisi, selain itu akun ber-email sama. */
  existing: { id: string; role: string; linkedTutorId: string | null } | null;
}

/** Tautan atur password hanya untuk akun baru atau akun tutor yang memang milik tutor ini. */
export function decideInvite({ tutor, email, existing }: InviteInput): InviteDecision {
  if (!tutor) return { error: 'Tutor tidak ditemukan.' };
  if (tutor.verification_status !== 'verified') return { error: 'Tutor belum diverifikasi.' };
  if (tutor.account_status !== 'active') return { error: 'Akun tutor tidak aktif.' };
  if (tutor.user_id) {
    if (!existing) return { error: 'Akun tutor ini tidak ditemukan. Periksa di Supabase > Authentication.' };
    if (existing.role !== 'tutor') return { error: 'Akun yang terhubung bukan akun tutor.' };
    return { action: 'reset', userId: existing.id };
  }
  if (!email) return { error: 'Isi email tutor dulu.' };
  if (existing) return { error: 'Email ini sudah dipakai akun lain. Pakai email lain, atau hapus akun lamanya di Supabase > Authentication.' };
  return { action: 'create' };
}
