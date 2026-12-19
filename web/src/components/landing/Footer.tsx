import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Logo } from '../ui/Logo';
import { fetchPublicBusiness } from '../../lib/api/settings';
import { DEFAULT_BUSINESS, displayWa } from '../../lib/business';
import { useTestimonials } from '../../hooks/useTestimonials';

export function Footer() {
  const [info, setInfo] = useState(DEFAULT_BUSINESS);
  const hasTestimonials = useTestimonials().length > 0;

  useEffect(() => {
    fetchPublicBusiness().then(setInfo).catch(() => {});
  }, []);

  return (
    <footer className="bg-[#1A1F3C] text-[#F0F4FF]">
      <div className="max-w-6xl mx-auto px-5 py-14 grid md:grid-cols-12 gap-10">
        <div className="md:col-span-6">
          <span className="inline-block bg-white rounded-2xl px-4 py-2"><Logo size={44} /></span>
          <p className="mt-3 max-w-xs text-[#9AA3BD]">Les privat yang cocok, dari tutor kampus terbaik.</p>
        </div>
        <div className="md:col-span-3 font-semibold space-y-2">
          <a className="block hover:text-[var(--yel)] transition" href="#tutor">Cari Tutor</a>
          <a className="block transition hover:opacity-70" href="#oprec">Info Oprec</a>
          {hasTestimonials && <a className="block transition hover:opacity-70" href="#testimoni">Testimoni</a>}
        </div>
        <div className="md:col-span-3 font-semibold space-y-2 text-[#9AA3BD]">
          <p>{info.email}</p><p><a className="hover:text-[var(--yel)] transition" href="https://www.instagram.com/friendlystudybuddy" target="_blank" rel="noopener noreferrer">Instagram: @friendlystudybuddy</a></p><p>WhatsApp: {displayWa(info.admin_wa)}</p><p>{info.hours}</p>
        </div>
      </div>
      <p className="text-center text-sm px-5 pb-2 text-[#9AA3BD]"><Link className="underline hover:text-white" to="/privasi">Kebijakan privasi</Link></p>
      <p className="text-center text-sm px-5 text-[#9AA3BD]">Didukung oleh Program Mahasiswa Wirausaha Politeknik Negeri Bandung</p>
      <p className="text-center text-sm pb-8 text-[#9AA3BD]">© 2026 Study Buddy.</p>
    </footer>
  );
}