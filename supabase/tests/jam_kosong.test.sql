-- Uji migration 018: jam kosong tutor. Tulis hanya lewat save_my_availability; tutor hanya melihat miliknya.
\i order_stubs.sql
\i ../migration/009_order_inti.sql
\i ../migration/010_tutor_tanpa_akun.sql

-- aturan lama di database nyata (salinan dari hak_akses.test.sql) yang baru berlaku setelah tutor punya akun
alter table public.tutors add constraint tutors_user_id_fkey foreign key (user_id) references public.users(id) on delete cascade;
alter table public.tutors enable row level security;
create policy tutors_select_all on public.tutors for select to public using (true);
create policy tutors_insert_self on public.tutors for insert to public with check (user_id = auth.uid());
create policy tutors_update_self on public.tutors for update to public using (user_id = auth.uid()) with check (user_id = auth.uid());
alter table public.tutor_documents enable row level security;
create policy docs_all_owner on public.tutor_documents for all to public
  using (tutor_id in (select id from public.tutors where user_id = auth.uid()) or public.is_admin())
  with check (tutor_id in (select id from public.tutors where user_id = auth.uid()) or public.is_admin());
\i ../migration/018_jam_kosong.sql
\i ../migration/018_jam_kosong.sql

do $$
declare
  admin_id uuid := '00000000-0000-0000-0000-00000000ad01';
  buddy_id uuid := '00000000-0000-0000-0000-0000000000b1';
  ua uuid := '00000000-0000-0000-0000-0000000000a1';  -- tutor A, sah
  ub uuid := '00000000-0000-0000-0000-0000000000a2';  -- tutor B, sah
  uc uuid := '00000000-0000-0000-0000-0000000000a3';  -- belum diverifikasi
  ud uuid := '00000000-0000-0000-0000-0000000000a4';  -- nonaktif
  ue uuid := '00000000-0000-0000-0000-0000000000a5';  -- akun tutor tanpa baris tutor
  ta uuid; tb uuid;
  besok date := (now() at time zone 'Asia/Jakarta')::date + 1;
  dasar jsonb; kasus record; m text; n bigint; t1 timestamptz;
begin
  insert into public.users (id, role, full_name) values
    (admin_id,'admin','Admin'), (buddy_id,'buddy','Buddy'), (ua,'tutor','A'), (ub,'tutor','B'), (uc,'tutor','C'), (ud,'tutor','D'), (ue,'tutor','E');
  insert into public.tutors (user_id, full_name, verification_status, account_status) values (ua,'A','verified','active') returning id into ta;
  insert into public.tutors (user_id, full_name, verification_status, account_status) values (ub,'B','verified','active') returning id into tb;
  insert into public.tutors (user_id, full_name, verification_status, account_status) values (uc,'C','pending','active'), (ud,'D','verified','inactive');

  dasar := jsonb_build_object('tz','WIB','subjects', jsonb_build_array('Fisika'),
    'weekly', '[{"weekday":1,"start":"09:00","end":"11:00"},{"weekday":1,"start":"11:00","end":"12:00"}]'::jsonb,
    'dates', jsonb_build_array(jsonb_build_object('date', besok, 'kind','libur'),
                               jsonb_build_object('date', besok + 1, 'kind','tambah','start','19:00','end','21:00')));

  -- [bukan tutor] [belum diverifikasi] [nonaktif]
  for kasus in select * from (values (buddy_id), (ue), (uc), (ud), (admin_id)) as v(uid) loop
    m := th.as_user('authenticated', kasus.uid, format('select public.save_my_availability(%L)', dasar));
    if m <> 'bukan_tutor' then raise exception 'GAGAL [bukan tutor %]: %', kasus.uid, m; end if;
  end loop;
  -- [anon]
  if has_function_privilege('anon', 'public.save_my_availability(jsonb)', 'execute') then raise exception 'GAGAL [anon execute]'; end if;

  -- [simpan]
  m := th.as_user('authenticated', ua, format('select public.save_my_availability(%L)', dasar));
  if m <> 'ok' then raise exception 'GAGAL [simpan]: %', m; end if;
  if (select count(*) from public.tutor_weekly_slots where tutor_id = ta) <> 2
     or (select count(*) from public.tutor_date_slots where tutor_id = ta) <> 2
     or (select subjects from public.tutors where id = ta) <> array['Fisika']
     or (select confirmed_at from public.tutor_availability where tutor_id = ta) is null then raise exception 'GAGAL [simpan: isi]'; end if;

  -- [ganti]
  select confirmed_at into t1 from public.tutor_availability where tutor_id = ta;
  m := th.as_user('authenticated', ua, format('select public.save_my_availability(%L)',
       dasar || '{"tz":"WIT","weekly":[{"weekday":7,"start":"08:00","end":"09:00"}],"dates":[]}'));
  if m <> 'ok' then raise exception 'GAGAL [ganti]: %', m; end if;
  if (select count(*) from public.tutor_weekly_slots where tutor_id = ta) <> 1
     or (select count(*) from public.tutor_date_slots where tutor_id = ta) <> 0
     or (select tz from public.tutor_availability where tutor_id = ta) <> 'WIT' then raise exception 'GAGAL [ganti: isi]'; end if;

  -- [jam] [tumpuk] [tanggal] [zona] [mapel]
  for kasus in
    select * from (values
      ('selesai sebelum mulai', dasar || '{"weekly":[{"weekday":1,"start":"11:00","end":"10:00"}]}', 'jam_tidak_valid'),
      ('selesai sama', dasar || '{"weekly":[{"weekday":1,"start":"10:00","end":"10:00"}]}', 'jam_tidak_valid'),
      ('hari 0', dasar || '{"weekly":[{"weekday":0,"start":"09:00","end":"10:00"}]}', 'jam_tidak_valid'),
      ('hari 8', dasar || '{"weekly":[{"weekday":8,"start":"09:00","end":"10:00"}]}', 'jam_tidak_valid'),
      ('jam ngawur', dasar || '{"weekly":[{"weekday":1,"start":"pagi","end":"10:00"}]}', 'jam_tidak_valid'),
      ('tanpa jam', dasar || '{"weekly":[{"weekday":1}]}', 'jam_tidak_valid'),
      ('tumpuk mingguan', dasar || '{"weekly":[{"weekday":1,"start":"09:00","end":"11:00"},{"weekday":1,"start":"10:00","end":"12:00"}]}', 'jam_bertumpuk'),
      ('tumpuk tanggal', dasar || jsonb_build_object('dates', jsonb_build_array(
          jsonb_build_object('date',besok,'kind','tambah','start','09:00','end','11:00'),
          jsonb_build_object('date',besok,'kind','tambah','start','10:00','end','12:00'))), 'jam_bertumpuk'),
      ('tambah tanpa jam', dasar || jsonb_build_object('dates', jsonb_build_array(jsonb_build_object('date',besok,'kind','tambah'))), 'jam_tidak_valid'),
      ('tanggal kemarin', dasar || jsonb_build_object('dates', jsonb_build_array(jsonb_build_object('date',besok - 2,'kind','libur'))), 'tanggal_tidak_valid'),
      ('terlalu jauh', dasar || jsonb_build_object('dates', jsonb_build_array(jsonb_build_object('date',besok + 90,'kind','libur'))), 'tanggal_tidak_valid'),
      ('jenis ngawur', dasar || jsonb_build_object('dates', jsonb_build_array(jsonb_build_object('date',besok,'kind','x'))), 'tanggal_tidak_valid'),
      ('zona', dasar || '{"tz":"GMT"}', 'zona_tidak_valid'),
      ('mapel kosong', dasar || '{"subjects":[]}', 'mapel_kosong')
    ) as t(nama, isi, harap)
  loop
    m := th.as_user('authenticated', ua, format('select public.save_my_availability(%L)', kasus.isi));
    if m <> kasus.harap then raise exception 'GAGAL [%]: %', kasus.nama, m; end if;
  end loop;

  -- [atomik] galat-galat di atas tidak mengubah isian lama
  if (select count(*) from public.tutor_weekly_slots where tutor_id = ta) <> 1
     or (select tz from public.tutor_availability where tutor_id = ta) <> 'WIT'
     or (select subjects from public.tutors where id = ta) <> array['Fisika'] then raise exception 'GAGAL [atomik]'; end if;

  -- [baca]
  m := th.as_user('authenticated', ub, format('select public.save_my_availability(%L)', dasar));
  n := th.count_as('authenticated', ua, format('select count(*) from public.tutor_weekly_slots where tutor_id = %L', tb));
  if n <> 0 then raise exception 'GAGAL [baca milik lain]: %', n; end if;
  n := th.count_as('authenticated', ua, 'select count(*) from public.tutor_weekly_slots');
  if n <> 1 then raise exception 'GAGAL [baca milik sendiri]: %', n; end if;
  n := th.count_as('authenticated', admin_id, 'select count(*) from public.tutor_weekly_slots');
  if n <> 3 then raise exception 'GAGAL [admin melihat semua]: %', n; end if;
  if th.count_as('anon', null, 'select count(*) from public.tutor_weekly_slots') <> -1 then raise exception 'GAGAL [anon baca]'; end if;
  -- [tulis langsung ditolak]
  m := th.as_user('authenticated', ua, format('insert into public.tutor_weekly_slots (tutor_id, weekday, start_time, end_time) values (%L, 2, ''09:00'', ''10:00'')', ta));
  if m = 'ok' then raise exception 'GAGAL [insert langsung]'; end if;
  m := th.as_user('authenticated', ua, 'delete from public.tutor_weekly_slots');
  if m = 'ok' then raise exception 'GAGAL [delete langsung]'; end if;
  -- [akun web tidak menulis tabel langsung] B masih akun biasa (aplikasi mobile), A diundang lewat web
  insert into public.tutor_web_accounts (user_id) values (ua);
  perform th.as_user('authenticated', ua, format('update public.tutors set full_name = %L where id = %L', 'Ganti', ta));
  if (select full_name from public.tutors where id = ta) <> 'A' then raise exception 'GAGAL [web: ubah profil]'; end if;
  perform th.as_user('authenticated', ua, format('delete from public.tutor_documents where tutor_id = %L', ta));
  if (select count(*) from public.tutor_documents where tutor_id = ta) <> 4 then raise exception 'GAGAL [web: hapus dokumen]'; end if;
  perform th.as_user('authenticated', ua, format('update public.tutor_documents set file_url = %L where tutor_id = %L', 'x', ta));
  if exists (select 1 from public.tutor_documents where tutor_id = ta and file_url = 'x') then raise exception 'GAGAL [web: ubah dokumen]'; end if;
  m := th.as_user('authenticated', ua, format('insert into public.tutors (user_id, full_name) values (%L, %L)', ua, 'Kedua'));
  if m = 'ok' then raise exception 'GAGAL [web: tambah tutor]'; end if;
  m := th.as_user('authenticated', ua, format('select public.save_my_availability(%L)', dasar));
  if m <> 'ok' then raise exception 'GAGAL [web: RPC tetap jalan]: %', m; end if;
  perform th.as_user('authenticated', ub, format('update public.tutors set full_name = %L where id = %L', 'B baru', tb));
  if (select full_name from public.tutors where id = tb) <> 'B baru' then raise exception 'GAGAL [akun mobile tidak berubah]'; end if;
  m := th.as_user('authenticated', ua, format('delete from public.tutor_web_accounts where user_id = %L', ua));
  if m = 'ok' then raise exception 'GAGAL [web: lepas tanda sendiri]'; end if;

  -- [hapus akun login] data tutor tetap ada
  delete from public.users where id = ua;
  if not exists (select 1 from public.tutors where id = ta and user_id is null) then raise exception 'GAGAL [hapus akun menghapus tutor]'; end if;
end $$;
