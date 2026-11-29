-- Uji migration 014: kolom deleted_at untuk calon pelanggan dan konten.
create table public.testimonials (id uuid primary key default gen_random_uuid(), name text, is_published boolean default true);
create table public.universities (id uuid primary key default gen_random_uuid(), name text, is_active boolean default true);
insert into public.manual_orders (name) values ('Lama');
insert into public.testimonials (name) values ('Lama');
insert into public.universities (name) values ('Lama');

\i ../migration/014_hapus_aman.sql
\i ../migration/014_hapus_aman.sql

do $$
declare t text;
begin
  foreach t in array array['manual_orders', 'testimonials', 'universities'] loop
    if not exists (select 1 from information_schema.columns
                    where table_schema = 'public' and table_name = t and column_name = 'deleted_at'
                      and data_type = 'timestamp with time zone' and is_nullable = 'YES') then
      raise exception 'GAGAL [kolom %]', t;
    end if;
  end loop;
  if (select count(*) from public.manual_orders where deleted_at is null) < 1
     or (select count(*) from public.testimonials where deleted_at is null and is_published) <> 1
     or (select count(*) from public.universities where deleted_at is null and is_active) <> 1 then
    raise exception 'GAGAL [data lama berubah]';
  end if;
  raise notice 'OK hapus_aman';
end $$;
