-- Study Buddy — Migration 014: hapus aman untuk calon pelanggan dan konten landing.
-- Baris yang dihapus dari web hanya ditandai deleted_at dan bisa dipulihkan. Hak akses tidak diubah.
-- Konten yang dihapus sekaligus disembunyikan oleh web (is_published / is_active = false). Aman dijalankan berulang.
alter table public.manual_orders add column if not exists deleted_at timestamptz;
alter table public.testimonials  add column if not exists deleted_at timestamptz;
alter table public.universities  add column if not exists deleted_at timestamptz;
