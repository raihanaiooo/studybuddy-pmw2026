/** Daftar menu sidebar admin dan alamat-alamat yang berhubungan, tanpa React agar bisa diuji. */

export type NavIconKey = 'dashboard' | 'orders' | 'schedule' | 'payments' | 'leads' | 'tutors' | 'payroll' | 'recap' | 'content' | 'diagnostics' | 'settings';

export interface NavItem {
  path: string;
  label: string;
  icon: NavIconKey;
}

export interface NavSection {
  heading: string | null;
  items: NavItem[];
}

export const NAV_SECTIONS: NavSection[] = [
  { heading: null, items: [{ path: '/dashboard', label: 'Dashboard', icon: 'dashboard' }] },
  { heading: 'Operasional', items: [
      { path: '/order', label: 'Order', icon: 'orders' },
      { path: '/jadwal', label: 'Jadwal', icon: 'schedule' },
      { path: '/pembayaran', label: 'Pembayaran', icon: 'payments' },
      { path: '/orders', label: 'Calon Pelanggan', icon: 'leads' },
    ],
  },
  { heading: 'Tutor', items: [
      { path: '/tutors', label: 'Tutor', icon: 'tutors' },
      { path: '/payroll', label: 'Payroll', icon: 'payroll' },
    ],
  },
  { heading: 'Laporan', items: [{ path: '/rekap', label: 'Rekap', icon: 'recap' }] },
  {
    heading: 'Landing Page',
    items: [
      { path: '/content', label: 'Manajemen Konten', icon: 'content' },
      { path: '/diagnostics', label: 'Diagnostic', icon: 'diagnostics' },
    ],
  },
  { heading: 'Sistem', items: [{ path: '/pengaturan', label: 'Pengaturan', icon: 'settings' }] },
];

/** Fitur yang datanya dari aplikasi mobile; ditahan (tidak ada di menu maupun rute). */
export const HELD_MOBILE_PREFIXES: readonly string[] = [
  '/bookings',
  '/payments',
  '/reschedules',
  '/complaints',
  '/tokens',
  '/performance',
];

/** Alamat lama yang digabung ke halaman baru. */
export const LEGACY_REDIRECTS: Record<string, string> = {
  '/tutor-applications': '/tutors?tab=pelamar',
  '/packages': '/pengaturan',
  '/settings': '/pengaturan',
};

export function isHeldPath(pathname: string): boolean {
  return HELD_MOBILE_PREFIXES.some((p) => pathname === p || pathname.startsWith(`${p}/`));
}
