import { Link } from 'react-router-dom';
import { DEFAULT_BUSINESS, displayWa } from '../lib/business';

export function PrivacyPage() {
  return (
    <main className="min-h-screen px-5 py-12" style={{ background: 'var(--bg)', color: 'var(--ink)' }}>
      <div className="max-w-2xl mx-auto">
        <Link to="/" className="text-sm font-bold text-[var(--mute)] hover:text-[var(--ink)]">Kembali ke beranda</Link>
        <h1 className="mt-6 text-4xl font-extrabold">Kebijakan privasi.</h1>
        <p className="mt-3 text-[var(--mute)]">Ringkasan cara Study Buddy memakai data yang kamu kirim lewat situs ini.</p>

        <h2 className="mt-8 text-xl font-extrabold">Data yang kami terima</h2>
        <ul className="mt-2 list-disc pl-5 space-y-1 text-[var(--mute)]">
          <li>Form order: nama, nomor WhatsApp, mapel, dan jenjang.</li>
          <li>Pendaftaran tutor: data diri, kontak, serta dokumen transkrip nilai dan KTM.</li>
          <li>Tes level English dan UTBK: jawaban tes, tanpa data pribadi.</li>
        </ul>

        <h2 className="mt-8 text-xl font-extrabold">Untuk apa data dipakai</h2>
        <ul className="mt-2 list-disc pl-5 space-y-1 text-[var(--mute)]">
          <li>Order dipakai admin untuk menghubungimu lewat WhatsApp dan mencarikan tutor.</li>
          <li>Dokumen pelamar tutor hanya dilihat admin Study Buddy untuk verifikasi.</li>
          <li>Data tidak dijual dan tidak dibagikan ke pihak lain untuk iklan.</li>
        </ul>

        <h2 className="mt-8 text-xl font-extrabold">Menghapus atau mengubah data</h2>
        <p className="mt-2 text-[var(--mute)]">
          Hubungi kami lewat WhatsApp {displayWa(DEFAULT_BUSINESS.admin_wa)} atau email {DEFAULT_BUSINESS.email}
          untuk meminta data diubah atau dihapus.
        </p>
      </div>
    </main>
  );
}
