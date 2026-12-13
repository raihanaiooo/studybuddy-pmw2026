export const inviteLink = (siteUrl: string, tokenHash: string) =>
  `${siteUrl}/tutor/buat-password?token_hash=${encodeURIComponent(tokenHash)}`;

export const inviteMessage = (name: string, siteUrl: string, tokenHash: string) =>
  `Halo Kak ${name}, ini akun tutor Study Buddy kamu. Buka tautan ini untuk membuat password, lalu isi jam kosongmu:\n${inviteLink(siteUrl, tokenHash)}\n\nTautan hanya bisa dipakai sekali.`;
