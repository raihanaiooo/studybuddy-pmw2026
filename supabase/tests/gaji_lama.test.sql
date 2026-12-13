-- Uji migration 016 (hak tutor dibulatkan ke rupiah per baris) dan seed/tandai_gaji_lama.sql.
\i order_stubs.sql
\i ../migration/009_order_inti.sql
\i ../migration/010_tutor_tanpa_akun.sql
\i ../migration/011_payroll_baru.sql
\i ../migration/016_payroll_rupiah.sql
\i ../migration/016_payroll_rupiah.sql

-- ---------- data seperti impor: Juli-Oktober selesai, November belum dibayar ----------
do $$
declare
  admin_id uuid := '00000000-0000-0000-0000-00000000ad01';
  t1 uuid := '00000000-0000-0000-0000-0000000000d1';
  t2 uuid := '00000000-0000-0000-0000-0000000000d2';
  o uuid;
begin
  insert into public.users (id, role, full_name) values (admin_id, 'admin', 'Admin');
  insert into public.tutors (id, full_name) values (t1, 'T1'), (t2, 'T2');

  -- Juli: tiga baris seperti slip asli (total 96.483) dan satu bonus
  insert into public.orders (form_no, buddy_name, service_name, kind, sessions_total, price_per_session, ordered_at)
    values ('FO901', 'A', 'Lepas', 'lepas', 4, 38000, date '2026-07-02') returning id into o;
  insert into public.order_sessions (order_id, tutor_id, sessions_count, rate, session_date, status) values
    (o, t1, 2, 38000, date '2026-07-05', 'selesai'), (o, t1, 1, 23833.33, date '2026-07-12', 'selesai'),
    (o, t1, 1, 38000, null, 'selesai');
  insert into public.order_adjustments (order_id, tutor_id, kind, amount, created_at) values (o, t1, 'bonus_tutor', 30000, timestamptz '2026-07-09 12:00+07');
  -- paket Agustus selesai di Oktober
  insert into public.orders (form_no, buddy_name, service_name, kind, sessions_total, price_per_session, ordered_at)
    values ('FO902', 'B', 'Paket', 'paket', 2, 50000, date '2026-08-02') returning id into o;
  insert into public.order_sessions (order_id, tutor_id, sessions_count, session_date, status) values
    (o, t2, 1, date '2026-08-10', 'selesai'), (o, t2, 1, date '2026-10-20', 'selesai');
  -- paket Oktober belum selesai: tidak boleh ditandai
  insert into public.orders (form_no, buddy_name, service_name, kind, sessions_total, price_per_session, ordered_at)
    values ('FO903', 'C', 'Paket', 'paket', 2, 50000, date '2026-10-05') returning id into o;
  insert into public.order_sessions (order_id, tutor_id, sessions_count, session_date, status) values
    (o, t2, 1, date '2026-10-06', 'selesai'), (o, t2, 1, date '2026-11-20', 'terjadwal');
  -- sesi November: belum dibayar
  insert into public.orders (form_no, buddy_name, service_name, kind, sessions_total, price_per_session, ordered_at)
    values ('FO904', 'D', 'Lepas', 'lepas', 1, 40000, date '2026-11-03') returning id into o;
  insert into public.order_sessions (order_id, tutor_id, sessions_count, session_date, status) values (o, t1, 1, date '2026-11-05', 'selesai');
end $$;

\i ../seed/tandai_gaji_lama.sql

do $$
declare
  admin_id uuid := '00000000-0000-0000-0000-00000000ad01';
  t1 uuid := '00000000-0000-0000-0000-0000000000d1';
  t2 uuid := '00000000-0000-0000-0000-0000000000d2';
  r record; n int; v numeric;
begin
  -- [pembulatan per baris] 53.200 + 16.683 + 26.600 = 96.483, ditambah bonus 30.000
  select * into r from public.payroll_records where tutor_id = t1 and period_month = 7;
  if not found or r.total_commission <> 96483 or r.total_due <> 126483 or r.total_gross <> 137833.33 then
    raise exception 'GAGAL [Juli t1]: % % %', r.total_commission, r.total_due, r.total_gross;
  end if;
  -- [lunas] semua payroll sampai Oktober lunas dengan transfer bertanggal akhir bulan
  select count(*) into n from public.payroll_records where period_year = 2026 and period_month <= 10 and status <> 'paid';
  if n <> 0 then raise exception 'GAGAL [belum lunas]: %', n; end if;
  select count(*) into n from public.payroll_transfers t join public.payroll_records p on p.id = t.payroll_id
   where t.transferred_at <> (make_date(2026, p.period_month, 1) + interval '1 month - 1 day')::date
      or t.amount <> p.total_due or t.note not like 'Dibayar sebelum pakai web%';
  if n <> 0 then raise exception 'GAGAL [transfer]: %', n; end if;
  -- [paket selesai] masuk
  select coalesce(sum(total_due), 0) into v from public.payroll_records where tutor_id = t2;
  if v <> 70000 then raise exception 'GAGAL [paket t2]: %', v; end if;
  -- [paket belum selesai] dan [November] tidak ditandai
  select count(*) into n from public.order_sessions s join public.orders o on o.id = s.order_id
   where o.form_no in ('FO903', 'FO904') and s.payroll_id is not null;
  if n <> 0 then raise exception 'GAGAL [ditandai padahal belum dibayar]: %', n; end if;
  if exists (select 1 from public.payroll_records where period_month > 10) then raise exception 'GAGAL [November dibuat]'; end if;

  -- [payroll November berikutnya] hanya sesi November
  perform set_config('request.jwt.claim.sub', admin_id::text, true);
  perform * from public.generate_payroll(11, 2026);
  select coalesce(sum(total_due), 0), count(*) into v, n from public.payroll_records where period_month = 11;
  if v <> 28000 or n <> 1 then raise exception 'GAGAL [November]: % %', v, n; end if;

  raise notice ' OK: gaji_lama.test.sql (migration 016 + tandai gaji lama)';
end $$;
