-- Uji migration 015: add_tutor (tambah tutor manual tanpa akun, dua tabel dalam satu transaksi).
\i order_stubs.sql
\i ../migration/009_order_inti.sql
\i ../migration/010_tutor_tanpa_akun.sql
\i ../migration/015_tambah_tutor.sql
\i ../migration/015_tambah_tutor.sql

do $$
declare
  admin_id uuid := '00000000-0000-0000-0000-00000000ad01';
  user_id  uuid := '00000000-0000-0000-0000-0000000000b1';
  dasar jsonb := '{"full_name": "  Rina Tutor ", "price_per_hour": 60000, "whatsapp": "6281234567890"}';
  lengkap jsonb := '{"full_name": "Budi Lengkap", "price_per_hour": 75000.5, "whatsapp": "6285700000000", "email": "b@x.id",
    "university": "Polban", "gpa": 3.75, "bio": "Halo", "payout_account": "BCA 123 a.n. Budi",
    "subjects": ["mtk", "fis"], "jenjang_diajar": ["sma"], "is_outsourced": true}';
  kasus record;
  m text; r record;
begin
  insert into public.users (id, role, full_name) values (admin_id, 'admin', 'Admin'), (user_id, 'buddy', 'Buddy');

  -- [bukan admin]
  m := th.as_user('authenticated', user_id, format('select public.add_tutor(%L)', dasar));
  if m <> 'bukan_admin' then raise exception 'GAGAL [bukan admin]: %', m; end if;
  -- [anon tanpa hak execute]
  if has_function_privilege('anon', 'public.add_tutor(jsonb)', 'execute') then raise exception 'GAGAL [anon execute]'; end if;

  -- [isian wajib]
  for kasus in
    select * from (values
      ('nama kosong', dasar || '{"full_name": "  "}', 'nama_tidak_valid'),
      ('tanpa nama', dasar - 'full_name', 'nama_tidak_valid'),
      ('harga nol', dasar || '{"price_per_hour": 0}', 'harga_tidak_valid'),
      ('tanpa harga', dasar - 'price_per_hour', 'harga_tidak_valid'),
      ('tanpa wa', dasar - 'whatsapp', 'whatsapp_tidak_valid'),
      ('wa belum dinormalkan', dasar || '{"whatsapp": "081234567890"}', 'whatsapp_tidak_valid')
    ) as t(nama, isi, harap)
  loop
    m := th.as_user('authenticated', admin_id, format('select public.add_tutor(%L)', kasus.isi));
    if m <> kasus.harap then raise exception 'GAGAL [%]: %', kasus.nama, m; end if;
  end loop;
  if exists (select 1 from public.tutors) then raise exception 'GAGAL [isian salah tersimpan]'; end if;

  -- [atomik] galat saat menyimpan data pribadi tidak menyisakan tutor
  alter table public.tutor_private add constraint uji_gagal check (payout_account is distinct from 'GAGALKAN');
  m := th.as_user('authenticated', admin_id, format('select public.add_tutor(%L)', dasar || '{"payout_account": "GAGALKAN"}'));
  if m = 'ok' then raise exception 'GAGAL [atomik: seharusnya galat]'; end if;
  if exists (select 1 from public.tutors) then raise exception 'GAGAL [atomik: tutor tertinggal]'; end if;
  alter table public.tutor_private drop constraint uji_gagal;

  -- [minimal] kolom opsional kosong menjadi null / daftar kosong
  m := th.as_user('authenticated', admin_id, format('select public.add_tutor(%L)', dasar));
  if m <> 'ok' then raise exception 'GAGAL [minimal]: %', m; end if;
  select t.*, p.whatsapp, p.email, p.payout_account into r
    from public.tutors t join public.tutor_private p on p.tutor_id = t.id where t.full_name = 'Rina Tutor';
  if not found or r.user_id is not null or r.verification_status <> 'verified' or r.account_status <> 'active' or r.is_featured
     or r.price_per_hour <> 60000 or r.whatsapp <> '6281234567890' or r.email is not null or r.payout_account is not null
     or r.university is not null or r.gpa is not null or r.subjects <> '{}' or r.jenjang_diajar <> '{}' or r.is_outsourced then
    raise exception 'GAGAL [minimal: isi]';
  end if;

  -- [lengkap]
  m := th.as_user('authenticated', admin_id, format('select public.add_tutor(%L)', lengkap));
  if m <> 'ok' then raise exception 'GAGAL [lengkap]: %', m; end if;
  select t.*, p.whatsapp, p.email, p.payout_account into r
    from public.tutors t join public.tutor_private p on p.tutor_id = t.id where t.full_name = 'Budi Lengkap';
  if not found or r.price_per_hour <> 75000.5 or r.university <> 'Polban' or r.gpa <> 3.75 or r.bio <> 'Halo'
     or r.subjects <> '{mtk,fis}' or r.jenjang_diajar <> '{sma}' or not r.is_outsourced
     or r.email <> 'b@x.id' or r.payout_account <> 'BCA 123 a.n. Budi' then
    raise exception 'GAGAL [lengkap: isi]';
  end if;

  raise notice ' OK: tambah_tutor.test.sql (migration 015)';
end $$;
