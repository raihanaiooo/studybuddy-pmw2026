-- Uji migration 013: link GMeet, harga order yang diubah ikut ke sesi, dan order bergaji terkunci tidak bisa dihapus.
\i order_stubs.sql
\i ../migration/009_order_inti.sql
\i ../migration/010_tutor_tanpa_akun.sql
\i ../migration/011_payroll_baru.sql
\i ../migration/012_kas_pendapatan_lain.sql
\i ../migration/013_order_input.sql
\i ../migration/013_order_input.sql

do $$
declare
  admin_id uuid := '00000000-0000-0000-0000-00000000ad01';
  t1 uuid := '00000000-0000-0000-0000-0000000000d1';
  o uuid; o2 uuid; s_biasa uuid; s_khusus uuid; s_kunci uuid; pay uuid;
  m text; v numeric; links text[];
begin
  insert into public.users (id, role, full_name) values (admin_id, 'admin', 'Admin');
  insert into public.tutors (id, full_name) values (t1, 'T1');

  -- [link gmeet] admin menyimpan beberapa link di data pribadi tutor, dan satu link di sesi
  m := th.as_user('authenticated', admin_id, format($q$insert into public.tutor_private (tutor_id, meet_links) values (%L, array['https://meet.google.com/aaa-bbbb-ccc','https://meet.google.com/ddd-eeee-fff'])$q$, t1));
  if m <> 'ok' then raise exception 'GAGAL [simpan link tutor]: %', m; end if;
  select meet_links into links from public.tutor_private where tutor_id = t1;
  if array_length(links, 1) <> 2 then raise exception 'GAGAL [jumlah link]: %', links; end if;

  insert into public.orders (buddy_name, service_name, kind, sessions_total, price_per_session) values ('A', 'X', 'lepas', 3, 50000) returning id into o;
  insert into public.order_sessions (order_id, tutor_id, sessions_count, status, meet_link, session_date)
    values (o, t1, 1, 'selesai', 'https://meet.google.com/aaa-bbbb-ccc', current_date) returning id into s_kunci;

  -- kunci sesi pertama: buat payroll lalu catat transfer
  perform set_config('request.jwt.claim.sub', admin_id::text, true);
  select id into pay from public.generate_payroll(extract(month from current_date)::int, extract(year from current_date)::int) limit 1;
  insert into public.payroll_transfers (payroll_id, amount) values (pay, 1000);

  insert into public.order_sessions (order_id, tutor_id, sessions_count) values (o, t1, 1) returning id into s_biasa;
  insert into public.order_sessions (order_id, tutor_id, sessions_count, rate) values (o, t1, 1, 12345) returning id into s_khusus;

  -- [harga diubah] hanya sesi bertarif lama yang belum terkunci yang mengikuti
  update public.orders set price_per_session = 60000, total_price = 180000 where id = o;
  select amount into v from public.order_sessions where id = s_biasa;
  if v <> 60000 then raise exception 'GAGAL [tarif sesi biasa ikut]: %', v; end if;
  select amount into v from public.order_sessions where id = s_khusus;
  if v <> 12345 then raise exception 'GAGAL [tarif khusus dipertahankan]: %', v; end if;
  select amount into v from public.order_sessions where id = s_kunci;
  if v <> 50000 then raise exception 'GAGAL [sesi terkunci tidak berubah]: %', v; end if;

  -- [hapus order terkunci ditolak]
  m := th.as_user('authenticated', admin_id, format($q$update public.orders set deleted_at = now() where id = %L$q$, o));
  if m <> 'payroll_terkunci' then raise exception 'GAGAL [hapus order terkunci]: %', m; end if;
  -- catatan order terkunci tetap boleh diubah
  m := th.as_user('authenticated', admin_id, format($q$update public.orders set notes = 'ok' where id = %L$q$, o));
  if m <> 'ok' then raise exception 'GAGAL [ubah catatan order terkunci]: %', m; end if;

  -- [hapus order biasa boleh]
  insert into public.orders (buddy_name, service_name, sessions_total, price_per_session) values ('B', 'X', 1, 1000) returning id into o2;
  m := th.as_user('authenticated', admin_id, format($q$update public.orders set deleted_at = now() where id = %L$q$, o2));
  if m <> 'ok' then raise exception 'GAGAL [hapus order biasa]: %', m; end if;

  raise notice ' OK: order_input.test.sql (migration 013)';
end $$;
