-- Study Buddy — Migration 013: penunjang input order dari web admin. Berlaku setelah migration 012. Aman dijalankan ulang.
-- 1. Link GMeet: daftar link tetap per tutor (admin saja) dan link yang dipakai tiap sesi.
-- 2. Harga per sesi order yang diubah ikut ke sesi yang masih memakai harga lama dan belum terkunci gaji.
-- 3. Order yang sesinya atau penyesuaiannya sudah masuk gaji terkunci tidak bisa dihapus.

alter table public.tutor_private  add column if not exists meet_links text[] not null default '{}';
alter table public.order_sessions add column if not exists meet_link text;

-- Penjaga sesi terkunci (migration 011) membandingkan seluruh baris; link boleh tetap diisi setelah gaji dibayar.
create or replace function public.order_sessions_lock_guard() returns trigger
language plpgsql set search_path = public as $$
declare
  boleh text[] := array['session_date', 'start_time', 'tz', 'date_note', 'duration_minutes', 'reschedule_count', 'reschedule_note', 'meet_link'];
begin
  if old.payroll_id is not null and public.payroll_is_locked(old.payroll_id)
     and (to_jsonb(new) - boleh) is distinct from (to_jsonb(old) - boleh) then
    raise exception 'payroll_terkunci';
  end if;
  return new;
end $$;

create or replace function public.orders_after_price_change() returns trigger
language plpgsql set search_path = public as $$
begin
  if new.price_per_session is distinct from old.price_per_session then
    update public.order_sessions
       set rate = new.price_per_session
     where order_id = new.id and deleted_at is null and rate = old.price_per_session
       and (payroll_id is null or not public.payroll_is_locked(payroll_id));
  end if;
  return null;
end $$;
drop trigger if exists trg_orders_after_price_change on public.orders;
create trigger trg_orders_after_price_change after update of price_per_session on public.orders
  for each row execute function public.orders_after_price_change();

create or replace function public.orders_delete_guard() returns trigger
language plpgsql set search_path = public as $$
begin
  if old.deleted_at is null and new.deleted_at is not null and (
       exists (select 1 from public.order_sessions s where s.order_id = old.id and s.deleted_at is null
                 and s.payroll_id is not null and public.payroll_is_locked(s.payroll_id))
    or exists (select 1 from public.order_adjustments a where a.order_id = old.id and a.deleted_at is null
                 and a.payroll_id is not null and public.payroll_is_locked(a.payroll_id))) then
    raise exception 'payroll_terkunci';
  end if;
  return new;
end $$;
drop trigger if exists trg_orders_delete_guard on public.orders;
create trigger trg_orders_delete_guard before update of deleted_at on public.orders
  for each row execute function public.orders_delete_guard();
