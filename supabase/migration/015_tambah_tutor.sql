-- Study Buddy — Migration 015: tambah tutor manual tanpa akun
-- Profil (tutors) dan data pribadi (tutor_private) disimpan dalam satu transaksi.
-- Aman dijalankan berulang. Berlaku setelah migration 010.
-- Kode kesalahan: bukan_admin, nama_tidak_valid, harga_tidak_valid, whatsapp_tidak_valid.
create or replace function public.add_tutor(p jsonb) returns uuid
language plpgsql security definer
set search_path = public
as $$
declare
  v_name  text := btrim(coalesce(p ->> 'full_name', ''));
  v_price numeric := (p ->> 'price_per_hour')::numeric;
  v_wa    text := coalesce(p ->> 'whatsapp', '');
  v_tutor uuid;
begin
  if not public.is_admin() then raise exception 'bukan_admin'; end if;
  if length(v_name) < 2 then raise exception 'nama_tidak_valid'; end if;
  if v_price is null or v_price <= 0 then raise exception 'harga_tidak_valid'; end if;
  if v_wa !~ '^62[0-9]{8,13}$' then raise exception 'whatsapp_tidak_valid'; end if;

  insert into public.tutors (full_name, university, gpa, bio, subjects, jenjang_diajar, price_per_hour,
                             verification_status, account_status, is_featured, is_outsourced)
  values (v_name, p ->> 'university', (p ->> 'gpa')::numeric, p ->> 'bio',
          array(select jsonb_array_elements_text(coalesce(p -> 'subjects', '[]'))),
          array(select jsonb_array_elements_text(coalesce(p -> 'jenjang_diajar', '[]'))),
          v_price, 'verified', 'active', false, coalesce((p ->> 'is_outsourced')::boolean, false))
  returning id into v_tutor;
  insert into public.tutor_private (tutor_id, whatsapp, email, payout_account)
  values (v_tutor, v_wa, p ->> 'email', p ->> 'payout_account');

  return v_tutor;
end $$;
revoke execute on function public.add_tutor(jsonb) from public, anon;
grant execute on function public.add_tutor(jsonb) to authenticated;
-- Muat ulang daftar fungsi di API Supabase.
notify pgrst, 'reload schema';
