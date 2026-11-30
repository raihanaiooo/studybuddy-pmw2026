-- Study Buddy: tandai gaji tutor Juli-Oktober 2026 sebagai LUNAS (dikonfirmasi sudah dibayar, 2026-11-30).
-- Jalankan SEKALI, setelah payroll-1-apply.sql. Satu transaksi: bila ada yang tidak beres, seluruhnya dibatalkan.
-- Membuat payroll per tutor per bulan, lalu mencatat transfer sebesar haknya, bertanggal akhir bulan (perkiraan).
-- Hanya sesi yang berhak dibayar: layanan lepas yang selesai, atau paket yang seluruh sesinya selesai.
begin;
do $$
declare
  c_cutoff constant date := date '2026-10-31';
  c_note   constant text := 'Dibayar sebelum pakai web (tanggal perkiraan)';
  v_admin  uuid;
  v_list   text;
  m        int;
begin
  if exists (select 1 from public.payroll_records where source = 'order') then
    raise exception 'sudah ada payroll dari web; gaji lama tidak ditandai ulang';
  end if;

  -- paket yang baru selesai setelah batas: gajinya mungkin belum dibayar, jadi diputuskan dulu
  select string_agg(distinct o.form_no, ', ') into v_list
    from public.orders o join public.order_sessions s on s.order_id = o.id
   where o.deleted_at is null and o.kind = 'paket' and o.status = 'done'
     and s.deleted_at is null and s.status = 'selesai' and s.session_date > c_cutoff
     and exists (select 1 from public.order_sessions x
                  where x.order_id = o.id and x.deleted_at is null and x.status = 'selesai'
                    and coalesce(x.session_date, o.ordered_at) <= c_cutoff);
  if v_list is not null then raise exception 'paket selesai setelah Oktober, periksa dulu: %', v_list; end if;

  -- generate_payroll hanya untuk admin; di SQL Editor tidak ada pengguna login, jadi dipinjam identitas satu admin
  select id into v_admin from public.users where role = 'admin' order by id limit 1;
  if v_admin is null then raise exception 'tidak ada akun admin'; end if;
  perform set_config('request.jwt.claim.sub', v_admin::text, true);
  perform set_config('request.jwt.claims', json_build_object('sub', v_admin, 'role', 'authenticated')::text, true);

  -- berurutan: tiap bulan dilunasi (terkunci) sebelum bulan berikutnya dihitung
  for m in 7..10 loop
    perform * from public.generate_payroll(m, 2026);
    insert into public.payroll_transfers (payroll_id, amount, transferred_at, note)
    select id, total_due, (make_date(2026, m, 1) + interval '1 month - 1 day')::date, c_note
      from public.payroll_records
     where source = 'order' and period_year = 2026 and period_month = m and total_due > 0;
  end loop;
end $$;
commit;
