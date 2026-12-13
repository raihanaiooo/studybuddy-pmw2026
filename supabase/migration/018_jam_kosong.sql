-- Study Buddy — Migration 018: jam kosong tutor.
-- Tutor membaca jam kosongnya sendiri; semua penulisan lewat save_my_availability. Aman dijalankan ulang.

create table if not exists public.tutor_availability (
  tutor_id     uuid primary key references public.tutors(id) on delete cascade,
  tz           text not null default 'WIB' check (tz in ('WIB', 'WITA', 'WIT')),
  confirmed_at timestamptz
);
create table if not exists public.tutor_weekly_slots (
  id         uuid primary key default gen_random_uuid(),
  tutor_id   uuid not null references public.tutors(id) on delete cascade,
  weekday    int  not null check (weekday between 1 and 7),  -- 1 = Senin
  start_time time not null,
  end_time   time not null,
  check (end_time > start_time)
);
create table if not exists public.tutor_date_slots (
  id         uuid primary key default gen_random_uuid(),
  tutor_id   uuid not null references public.tutors(id) on delete cascade,
  slot_date  date not null,
  kind       text not null check (kind in ('libur', 'tambah')),
  start_time time,
  end_time   time,
  check ((kind = 'libur' and start_time is null and end_time is null)
      or (kind = 'tambah' and start_time is not null and end_time > start_time))
);
create index if not exists tutor_weekly_slots_tutor_idx on public.tutor_weekly_slots (tutor_id);
create index if not exists tutor_date_slots_tutor_idx on public.tutor_date_slots (tutor_id, slot_date);

-- Tutor milik pengguna yang login; hanya yang terverifikasi dan aktif.
create or replace function public.current_tutor_id() returns uuid
language sql stable security definer set search_path = public as $$
  select id from public.tutors
   where user_id = auth.uid() and verification_status = 'verified' and account_status = 'active'
   order by id limit 1
$$;
revoke execute on function public.current_tutor_id() from public, anon;
grant execute on function public.current_tutor_id() to authenticated;

do $$
declare t text;
begin
  foreach t in array array['tutor_availability', 'tutor_weekly_slots', 'tutor_date_slots'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select on public.%I to authenticated', t);
    execute format('drop policy if exists %I on public.%I', t || '_read', t);
    execute format('create policy %I on public.%I for select to authenticated using (public.is_admin() or tutor_id = public.current_tutor_id())', t || '_read', t);
  end loop;
end $$;

-- Mengganti seluruh jam kosong tutor yang login.
-- Kode kesalahan: bukan_tutor, zona_tidak_valid, mapel_kosong, jam_tidak_valid, jam_bertumpuk, tanggal_tidak_valid.
create or replace function public.save_my_availability(p jsonb) returns timestamptz
language plpgsql security definer set search_path = public as $$
declare
  v_tutor    uuid := public.current_tutor_id();
  v_today    date := (now() at time zone 'Asia/Jakarta')::date;
  v_tz       text := p ->> 'tz';
  v_subjects text[];
  v_item     jsonb;
  v_day      int;
  v_date     date;
  v_kind     text;
  v_start    time;
  v_end      time;
  v_now      timestamptz := now();
begin
  if v_tutor is null then raise exception 'bukan_tutor'; end if;
  if v_tz is null or v_tz not in ('WIB', 'WITA', 'WIT') then raise exception 'zona_tidak_valid'; end if;
  select array_agg(distinct btrim(s)) into v_subjects
    from jsonb_array_elements_text(coalesce(p -> 'subjects', '[]')) s where btrim(s) <> '' and length(btrim(s)) <= 50;
  if v_subjects is null then raise exception 'mapel_kosong'; end if;
  if jsonb_array_length(coalesce(p -> 'weekly', '[]')) > 70 or jsonb_array_length(coalesce(p -> 'dates', '[]')) > 200 then
    raise exception 'jam_tidak_valid';
  end if;

  -- baris ini dikunci sampai selesai sehingga dua simpanan bersamaan tidak tercampur
  insert into public.tutor_availability (tutor_id, tz, confirmed_at) values (v_tutor, v_tz, v_now)
  on conflict (tutor_id) do update set tz = excluded.tz, confirmed_at = excluded.confirmed_at;
  delete from public.tutor_weekly_slots where tutor_id = v_tutor;
  delete from public.tutor_date_slots where tutor_id = v_tutor;

  for v_item in select * from jsonb_array_elements(coalesce(p -> 'weekly', '[]')) loop
    begin
      v_day := (v_item ->> 'weekday')::int;
      v_start := (v_item ->> 'start')::time;
      v_end := (v_item ->> 'end')::time;
    exception when others then raise exception 'jam_tidak_valid';
    end;
    if v_day is null or v_day not between 1 and 7 or v_start is null or v_end is null or v_end <= v_start then
      raise exception 'jam_tidak_valid';
    end if;
    if exists (select 1 from public.tutor_weekly_slots
                where tutor_id = v_tutor and weekday = v_day and start_time < v_end and end_time > v_start) then
      raise exception 'jam_bertumpuk';
    end if;
    insert into public.tutor_weekly_slots (tutor_id, weekday, start_time, end_time) values (v_tutor, v_day, v_start, v_end);
  end loop;

  for v_item in select * from jsonb_array_elements(coalesce(p -> 'dates', '[]')) loop
    v_kind := v_item ->> 'kind';
    begin
      v_date := (v_item ->> 'date')::date;
    exception when others then raise exception 'tanggal_tidak_valid';
    end;
    if v_date is null or v_date < v_today or v_date > v_today + 90 or v_kind is null or v_kind not in ('libur', 'tambah') then
      raise exception 'tanggal_tidak_valid';
    end if;
    v_start := null;
    v_end := null;
    if v_kind = 'tambah' then
      begin
        v_start := (v_item ->> 'start')::time;
        v_end := (v_item ->> 'end')::time;
      exception when others then raise exception 'jam_tidak_valid';
      end;
      if v_start is null or v_end is null or v_end <= v_start then raise exception 'jam_tidak_valid'; end if;
      if exists (select 1 from public.tutor_date_slots
                  where tutor_id = v_tutor and slot_date = v_date and kind = 'tambah' and start_time < v_end and end_time > v_start) then
        raise exception 'jam_bertumpuk';
      end if;
    end if;
    insert into public.tutor_date_slots (tutor_id, slot_date, kind, start_time, end_time) values (v_tutor, v_date, v_kind, v_start, v_end);
  end loop;

  update public.tutors set subjects = v_subjects where id = v_tutor;
  return v_now;
end $$;
revoke execute on function public.save_my_availability(jsonb) from public, anon;
grant execute on function public.save_my_availability(jsonb) to authenticated;
-- ============================================================
-- Akun tutor web hanya menulis lewat RPC
-- Policy lama (tutors_update_self, docs_all_owner, dan lainnya) dibuat untuk aplikasi mobile dan baru
-- mengenai tutor setelah tutors.user_id terisi. Akun yang diundang lewat web ditandai di sini (hanya
-- oleh edge function) dan ditolak menulis langsung. Akun aplikasi mobile tidak terpengaruh.
-- Tabel baru di migration berikutnya perlu policy yang sama.
-- ============================================================
create table if not exists public.tutor_web_accounts (
  user_id    uuid primary key references public.users(id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.tutor_web_accounts enable row level security;
revoke all on public.tutor_web_accounts from anon, authenticated;

create or replace function public.is_web_tutor() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.tutor_web_accounts where user_id = auth.uid())
$$;
revoke execute on function public.is_web_tutor() from public, anon;
grant execute on function public.is_web_tutor() to authenticated;

do $$
declare t text;
begin
  for t in select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
            where n.nspname = 'public' and c.relkind = 'r' and c.relrowsecurity loop
    execute format('drop policy if exists web_tutor_no_insert on public.%I', t);
    execute format('drop policy if exists web_tutor_no_update on public.%I', t);
    execute format('drop policy if exists web_tutor_no_delete on public.%I', t);
    execute format('create policy web_tutor_no_insert on public.%I as restrictive for insert to authenticated with check (not public.is_web_tutor())', t);
    execute format('create policy web_tutor_no_update on public.%I as restrictive for update to authenticated using (not public.is_web_tutor())', t);
    execute format('create policy web_tutor_no_delete on public.%I as restrictive for delete to authenticated using (not public.is_web_tutor())', t);
  end loop;
end $$;

-- Menghapus akun login tidak boleh ikut menghapus data tutor (beserta jam kosong dan dokumennya).
do $$
declare c text;
begin
  select conname into c from pg_constraint
   where conrelid = 'public.tutors'::regclass and contype = 'f'
     and conkey = array[(select attnum from pg_attribute where attrelid = 'public.tutors'::regclass and attname = 'user_id')];
  if c is not null then
    execute format('alter table public.tutors drop constraint %I', c);
    alter table public.tutors add constraint tutors_user_id_fkey foreign key (user_id) references public.users(id) on delete set null;
  end if;
end $$;

-- Muat ulang daftar fungsi di API Supabase.
notify pgrst, 'reload schema';
