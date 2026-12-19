-- Study Buddy — Migration 017: kontak publik dari Info Bisnis.
-- Pengunjung tidak boleh membaca app_settings; fungsi ini hanya membuka nomor WA admin, email, dan jam layanan.
create or replace function public.public_business() returns jsonb
language sql stable security definer
set search_path = public
as $$
  select jsonb_strip_nulls(jsonb_build_object(
    'admin_wa', value -> 'admin_wa', 'email', value -> 'email', 'hours', value -> 'hours'))
  from public.app_settings where key = 'business'
$$;
revoke execute on function public.public_business() from public;
grant execute on function public.public_business() to anon, authenticated;
