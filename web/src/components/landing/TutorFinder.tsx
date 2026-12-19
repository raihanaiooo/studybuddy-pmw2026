import { useState, useEffect } from 'react';
import { supabase } from '../../lib/supabase';
import { Link } from 'react-router-dom';
import { Loader2, Star } from 'lucide-react';
import { buildTutorOrderPath } from '../../lib/diagnostic/order';
import { ADMIN_WA_NUMBER } from '../../lib/whatsapp';

const WA_URL = `https://wa.me/${ADMIN_WA_NUMBER}?text=${encodeURIComponent('Halo admin Study Buddy, saya mau dicarikan tutor.')}`;
const BUDGETS = [100, 150, 200];

function WaCta({ children }: { children: string }) {
  return (
    <a
      href={WA_URL}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex items-center justify-center font-extrabold rounded-2xl py-2.5 px-5 text-sm bg-[var(--yel)] text-[var(--ink)] shadow-[0_4px_0_#B87A00] hover:-translate-y-0.5 active:translate-y-1 active:shadow-none transition-all"
    >
      {children}
    </a>
  );
}

const MAPEL_LABELS: Record<string, string> = {
  mtk: 'Matematika',
  fis: 'Fisika',
  ing: 'B. Inggris',
  sd: 'SD',
  smp: 'SMP',
  sma: 'SMA'
};

export function TutorFinder() {
  const [tutors, setTutors] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState({ mapel: 'mtk', jenjang: 'sma', budget: '150' });

  useEffect(() => {
    const fetchTutors = async () => {
      setLoading(true);
      // View tutors_public hanya memuat tutor verified dan featured, dengan kolom yang ditampilkan saja
      const { data, error } = await supabase
        .from('tutors_public')
        .select('id, full_name, university, bio, subjects, jenjang_diajar, price_per_hour, rating, featured_match_percent, featured_reason')
        .limit(3);

      if (data && !error) {
        // Sesuaikan format data DB ke format UI
        const formatted = data.map((t, i) => {
          // Konversi harga: jika price_per_hour = 130000, jadi 130 (untuk ditampilin "Rp130rb")
          const priceNum = t.price_per_hour ? t.price_per_hour / 1000 : 100;

          // Buat background warna selang-seling
          const colors = [
            { bg: 'bg-[var(--blue)]', text: 'text-white' },
            { bg: 'bg-[var(--bdark)]', text: 'text-white' },
            { bg: 'bg-[var(--yel)]', text: 'text-[var(--ink)]' }
          ];
          const color = colors[i % colors.length];

          return {
            id: t.id,
            initials: t.full_name ? t.full_name.substring(0, 2).toUpperCase() : 'TR',
            name: t.full_name,
            campus: `${t.university || 'Kampus'} · ${t.bio?.split('.')[0] || 'Tutor'}`,
            badge: `Cocok · ${t.featured_match_percent || 95}%`,
            desc: t.featured_reason || 'Tutor berpengalaman dan siap membantu persiapan ujianmu.',
            price: priceNum.toString(),
            rating: t.rating ? t.rating.toString() : '5.0',
            // Pastikan mapel di DB cocok dengan filter (mtk, fis, dll)
            mapel: t.subjects?.length > 0 ? t.subjects : ['mtk'],
            jenjang: t.jenjang_diajar?.length > 0 ? t.jenjang_diajar : ['sma'],
            bg: color.bg,
            text: color.text
          };
        });
        setTutors(formatted);
        // Default filter diarahkan ke tutor pertama supaya hasil awal tidak kosong
        const first = formatted[0];
        if (first) {
          const mapel = ['mtk', 'fis', 'ing'].find(m => first.mapel.some((x: string) => x.toLowerCase().includes(m)));
          const jenjang = ['smp', 'sma'].find(j => first.jenjang.some((x: string) => x.toLowerCase().includes(j)));
          const budget = BUDGETS.find(b => b >= +first.price);
          setFilter(f => ({
            mapel: mapel ?? f.mapel,
            jenjang: jenjang ?? f.jenjang,
            budget: budget ? String(budget) : f.budget,
          }));
        }
      }
      setLoading(false);
    };
    fetchTutors();
  }, []);

  // Filter Tutor berdasarkan state
  const filteredTutors = tutors.filter(t =>
    t.mapel.some((m: string) => m.toLowerCase().includes(filter.mapel.toLowerCase())) &&
    t.jenjang.some((j: string) => j.toLowerCase().includes(filter.jenjang.toLowerCase())) &&
    +t.price <= +filter.budget
  );

  const noTutors = !loading && tutors.length === 0;

  return (
    <section id="tutor" className="py-20 md:py-28 bg-[var(--card)]">
      <div className="max-w-6xl mx-auto px-5">
        <div className="grid md:grid-cols-12 gap-8 mb-12">
          <h2 className="md:col-span-7 text-4xl md:text-6xl font-extrabold leading-[1.02] text-[var(--ink)]">
            {noTutors ? 'Admin mencarikan tutor yang cocok untukmu.' : 'Sistem kami memilih tutor, kamu tinggal belajar.'}
          </h2>
          <p className="md:col-span-4 md:col-start-9 text-[var(--mute)] leading-relaxed self-end">
            {noTutors ? 'Ceritakan mapel, jenjang, dan budget kamu. Admin mencocokkan dengan tutor yang tersedia, lalu menghubungimu lewat WhatsApp.' : 'Isi tiga hal saja. Study Buddy mencocokkan gaya mengajar, jadwal, dan harga, lalu mengurutkan tutor dari yang paling pas.'}
          </p>
        </div>

        <div className="mb-8 flex flex-wrap items-center justify-between gap-4 rounded-2xl border-2 border-[var(--line)] bg-[var(--bg)] p-4 md:p-5">
          <p className="font-bold text-[var(--ink)]">Belum tahu harus mulai dari mana?</p>
          <div className="flex flex-wrap gap-3">
            <Link
              to="/tes-english"
              className="inline-flex items-center justify-center font-extrabold rounded-2xl py-2 px-5 text-sm bg-[var(--blue)] text-white shadow-[0_4px_0_var(--bdark)] hover:-translate-y-0.5 hover:shadow-[0_6px_0_var(--bdark)] active:translate-y-1 active:shadow-none transition-all"
            >
              Cek level English kamu
            </Link>
            <Link
              to="/tes-utbk"
              className="inline-flex items-center justify-center font-extrabold rounded-2xl py-2 px-5 text-sm bg-[var(--blue)] text-white shadow-[0_4px_0_var(--bdark)] hover:-translate-y-0.5 hover:shadow-[0_6px_0_var(--bdark)] active:translate-y-1 active:shadow-none transition-all"
            >
              Cek kesiapan UTBK kamu
            </Link>
          </div>
        </div>

        {!loading && tutors.length === 0 ? (
          <div className="rounded-[2rem] border-2 border-[var(--line)] p-6 md:p-8 bg-[var(--bg)] flex flex-wrap items-center justify-between gap-4">
            <p className="font-bold text-[var(--ink)] max-w-xl">Ceritakan mapel, jenjang, dan budget kamu. Admin akan mencarikan tutor yang paling cocok lewat WhatsApp.</p>
            <WaCta>Chat admin di WhatsApp</WaCta>
          </div>
        ) : (
        <div className="rounded-[2rem] border-2 border-[var(--line)] p-5 md:p-8 bg-[var(--bg)]">
          {/* FILTERS */}
          <div className="grid md:grid-cols-3 gap-6 mb-8">
            {/* Mapel */}
            <div>
              <p className="font-extrabold mb-2 text-sm text-[var(--ink)]">Mapel</p>
              <div className="flex flex-wrap gap-2">
                {['mtk', 'fis', 'ing'].map(m => (
                  <button
                    key={m}
                    onClick={() => setFilter({...filter, mapel: m})}
                    className={`rounded-full px-4 py-1.5 font-bold text-sm border-2 transition-colors ${filter.mapel === m ? 'bg-[var(--blue)] border-[var(--blue)] text-white' : 'bg-[var(--card)] border-[var(--line)] text-[var(--ink)] hover:border-[var(--blue)]'}`}
                  >
                    {MAPEL_LABELS[m]}
                  </button>
                ))}
              </div>
            </div>
            {/* Jenjang */}
            <div>
              <p className="font-extrabold mb-2 text-sm text-[var(--ink)]">Jenjang</p>
              <div className="flex flex-wrap gap-2">
                {['smp', 'sma'].map(j => (
                  <button
                    key={j}
                    onClick={() => setFilter({...filter, jenjang: j})}
                    className={`rounded-full px-4 py-1.5 font-bold text-sm border-2 transition-colors ${filter.jenjang === j ? 'bg-[var(--blue)] border-[var(--blue)] text-white' : 'bg-[var(--card)] border-[var(--line)] text-[var(--ink)] hover:border-[var(--blue)]'}`}
                  >
                    {MAPEL_LABELS[j]}
                  </button>
                ))}
              </div>
            </div>
            {/* Budget */}
            <div>
              <p className="font-extrabold mb-2 text-sm text-[var(--ink)]">Budget per sesi</p>
              <div className="flex flex-wrap gap-2">
                {['100', '150', '200'].map(b => (
                  <button
                    key={b}
                    onClick={() => setFilter({...filter, budget: b})}
                    className={`rounded-full px-4 py-1.5 font-bold text-sm border-2 transition-colors ${filter.budget === b ? 'bg-[var(--blue)] border-[var(--blue)] text-white' : 'bg-[var(--card)] border-[var(--line)] text-[var(--ink)] hover:border-[var(--blue)]'}`}
                  >
                    ≤ {b}rb
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* RESULT TEXT */}
          {!loading && (
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
              <p className="font-bold text-[var(--ink)]">
                {filteredTutors.length > 0
                  ? `${filteredTutors.length} tutor cocok untuk ${MAPEL_LABELS[filter.mapel]} · ${MAPEL_LABELS[filter.jenjang]} · ≤ ${filter.budget}rb`
                  : `Belum ada tutor publik untuk ${MAPEL_LABELS[filter.mapel]} · ${MAPEL_LABELS[filter.jenjang]} · ≤ ${filter.budget}rb. Admin bisa carikan lewat WhatsApp.`}
              </p>
              {filteredTutors.length === 0 && <WaCta>Minta dicarikan tutor</WaCta>}
            </div>
          )}

          {/* TUTOR CARDS */}
          {loading ? (
             <div className="flex justify-center py-10">
               <Loader2 className="animate-spin text-[var(--blue)]" size={32} />
             </div>
          ) : (
            <div className="grid md:grid-cols-3 gap-6 items-start">
              {tutors.map((t, i) => {
                const isMatch = filteredTutors.find(f => f.id === t.id);
                const marginTop = i === 1 ? 'md:mt-10' : i === 2 ? 'md:mt-20' : 'md:mt-0';

                return (
                  <article
                    key={t.id}
                    className={`bg-[var(--card)] rounded-3xl p-6 border-2 transition-all duration-300 ${marginTop} ${isMatch ? 'border-[var(--blue)] opacity-100 scale-100 shadow-[0_18px_0_-8px_var(--line),0_24px_40px_-18px_rgba(26,94,170,.35)] hover:-translate-y-1.5 hover:rotate-[-0.6deg]' : 'border-[var(--line)] opacity-35 scale-95'}`}
                  >
                    <div className="flex items-center gap-4">
                      <div className={`w-14 h-14 rounded-2xl grid place-items-center text-xl font-extrabold ${t.bg} ${t.text}`}>
                        {t.initials}
                      </div>
                      <div>
                        <h3 className="font-extrabold text-xl text-[var(--ink)]">{t.name}</h3>
                        <p className="text-sm text-[var(--mute)]">{t.campus}</p>
                      </div>
                    </div>
                    <span className={`inline-block mt-4 rounded-full px-3 py-1 text-xs font-extrabold ${isMatch ? 'bg-[var(--yel)] text-[var(--ink)]' : 'bg-[var(--soft)] text-[var(--ink)]'}`}>
                      {t.badge}
                    </span>
                    <p className="mt-3 text-[var(--mute)] text-sm leading-relaxed line-clamp-3">{t.desc}</p>
                    <div className="mt-5 flex items-end justify-between">
                      <p className="font-extrabold text-xl text-[var(--ink)]">
                        Rp{t.price}rb<span className="text-sm text-[var(--mute)] font-semibold">/sesi</span>
                      </p>
                      <span className="font-bold text-sm text-[var(--ink)] flex items-center gap-1">
                        <Star size={14} className="fill-[var(--yel)] text-[var(--yel)]" /> {t.rating}
                      </span>
                    </div>
                    <Link
                      to={buildTutorOrderPath(t.name)}
                      className="mt-5 inline-flex w-full items-center justify-center font-extrabold rounded-2xl py-2.5 px-5 text-sm bg-[var(--yel)] text-[var(--ink)] shadow-[0_4px_0_#B87A00] hover:-translate-y-0.5 active:translate-y-1 active:shadow-none transition-all"
                    >
                      Pilih tutor ini
                    </Link>
                  </article>
                );
              })}
            </div>
          )}
        </div>
        )}
      </div>
    </section>
  );
}