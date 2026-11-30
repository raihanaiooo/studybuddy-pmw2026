-- Study Buddy — Migration 016: hak tutor di payroll dibulatkan ke rupiah penuh per baris (seperti slip asli).
-- Hanya mengganti fungsi generate_payroll dari migration 011; payroll yang sudah terkunci tidak berubah.
-- Aman dijalankan berulang.
create or replace function public.generate_payroll(p_month int, p_year int) returns setof public.payroll_records
language plpgsql security definer
set search_path = public
as $$
declare
  v_end    date;
  v_tutor  uuid;
  v_pr     public.payroll_records%rowtype;
  v_count  int; v_sess numeric; v_share numeric; v_ext numeric; v_extshare numeric; v_bonus numeric; v_ded numeric;
begin
  if not public.is_admin() then raise exception 'bukan_admin'; end if;
  if p_month is null or p_month not between 1 and 12 or p_year is null or p_year not between 2000 and 2100 then
    raise exception 'bulan_tidak_valid';
  end if;
  v_end := (make_date(p_year, p_month, 1) + interval '1 month - 1 day')::date;

  -- 1) lepaskan yang tidak lagi berhak dari payroll bulan ini yang belum terkunci
  update public.order_sessions s set payroll_id = null
    from public.payroll_records p
   where s.payroll_id = p.id and p.period_month = p_month and p.period_year = p_year
     and not public.payroll_is_locked(p.id)
     and not exists (
       select 1 from public.orders o
        where o.id = s.order_id and o.deleted_at is null and (o.kind = 'lepas' or o.status = 'done')
          and s.deleted_at is null and s.recipient = 'tutor' and s.status = 'selesai' and s.tutor_id = p.tutor_id
          and coalesce(s.session_date, o.ordered_at) <= v_end);
  update public.order_adjustments a set payroll_id = null
    from public.payroll_records p
   where a.payroll_id = p.id and p.period_month = p_month and p.period_year = p_year
     and not public.payroll_is_locked(p.id)
     and not exists (
       select 1 from public.orders o
        where o.id = a.order_id and o.deleted_at is null and a.deleted_at is null and a.tutor_id = p.tutor_id
          and a.kind in ('extend', 'bonus_tutor', 'potongan'));

  -- 2) tutor yang dihitung: punya item baru yang berhak, atau sudah punya payroll bulan ini yang belum terkunci
  for v_tutor in
    select s.tutor_id
      from public.order_sessions s join public.orders o on o.id = s.order_id
     where s.deleted_at is null and o.deleted_at is null and s.recipient = 'tutor' and s.payroll_id is null
       and s.status = 'selesai' and (o.kind = 'lepas' or o.status = 'done')
       and coalesce(s.session_date, o.ordered_at) <= v_end
    union
    select a.tutor_id
      from public.order_adjustments a join public.orders o on o.id = a.order_id
     where a.deleted_at is null and o.deleted_at is null and a.payroll_id is null and a.tutor_id is not null
       and a.kind in ('extend', 'bonus_tutor', 'potongan')
       and (a.created_at at time zone 'Asia/Jakarta')::date <= v_end
    union
    select p.tutor_id from public.payroll_records p
     where p.period_month = p_month and p.period_year = p_year and not public.payroll_is_locked(p.id)
    order by 1
  loop
    select * into v_pr from public.payroll_records
     where tutor_id = v_tutor and period_month = p_month and period_year = p_year for update;
    if found and public.payroll_is_locked(v_pr.id) then continue; end if;
    if not found then
      insert into public.payroll_records (tutor_id, period_month, period_year, status, source)
      values (v_tutor, p_month, p_year, 'pending', 'order') returning * into v_pr;
    end if;

    update public.order_sessions s set payroll_id = v_pr.id
      from public.orders o
     where o.id = s.order_id and s.tutor_id = v_tutor and s.deleted_at is null and o.deleted_at is null
       and s.recipient = 'tutor' and s.payroll_id is null and s.status = 'selesai'
       and (o.kind = 'lepas' or o.status = 'done') and coalesce(s.session_date, o.ordered_at) <= v_end;
    update public.order_adjustments a set payroll_id = v_pr.id
      from public.orders o
     where o.id = a.order_id and a.tutor_id = v_tutor and a.deleted_at is null and o.deleted_at is null and a.payroll_id is null
       and a.kind in ('extend', 'bonus_tutor', 'potongan')
       and (a.created_at at time zone 'Asia/Jakarta')::date <= v_end;

    select coalesce(sum(sessions_count), 0), coalesce(sum(amount), 0), coalesce(sum(round(amount * tutor_pct / 100)), 0)
      into v_count, v_sess, v_share
      from public.order_sessions where payroll_id = v_pr.id and deleted_at is null;
    select coalesce(sum(amount) filter (where kind = 'extend'), 0),
           coalesce(sum(round(amount * tutor_pct / 100)) filter (where kind = 'extend'), 0),
           coalesce(sum(amount) filter (where kind = 'bonus_tutor'), 0),
           coalesce(sum(amount) filter (where kind = 'potongan'), 0)
      into v_ext, v_extshare, v_bonus, v_ded
      from public.order_adjustments where payroll_id = v_pr.id and deleted_at is null;

    update public.payroll_records
       set total_sessions   = v_count,
           total_gross      = v_sess + v_ext,
           total_commission = v_share + v_extshare,
           total_bonus      = v_bonus,
           total_deductions = v_ded,
           total_due        = v_share + v_extshare + v_bonus - v_ded
     where id = v_pr.id
     returning * into v_pr;
    return next v_pr;
  end loop;
  return;
end $$;
revoke execute on function public.generate_payroll(int, int) from public, anon;
grant execute on function public.generate_payroll(int, int) to authenticated;
