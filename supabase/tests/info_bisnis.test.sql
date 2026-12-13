-- Uji migration 017: pengunjung hanya melihat kontak publik, bukan rekening atau pengaturan lain.
\i order_stubs.sql
\i ../migration/009_order_inti.sql
\i ../migration/017_info_bisnis.sql
\i ../migration/017_info_bisnis.sql

do $$
declare n bigint; r jsonb;
begin
  -- [belum diisi]
  if public.public_business() <> '{}'::jsonb then raise exception 'GAGAL [kosong]'; end if;

  update public.app_settings set value = '{"admin_wa":"628111111111","email":"a@b.id","hours":"Setiap hari","rekening":"BCA 1","slip_signer":"X"}' where key = 'business';

  -- [anon hanya kontak]
  set local role anon;
  r := public.public_business();
  reset role;
  if r <> '{"admin_wa":"628111111111","email":"a@b.id","hours":"Setiap hari"}'::jsonb then raise exception 'GAGAL [isi publik]: %', r; end if;

  -- [anon tetap tidak bisa membaca tabel]
  n := th.count_as('anon', null, 'select count(*) from public.app_settings');
  if n > 0 then raise exception 'GAGAL [anon membaca app_settings]'; end if;
end $$;
