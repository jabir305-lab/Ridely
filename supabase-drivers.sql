-- =====================================================================
-- Ridely: driver applications, documents and profile photos
-- Run after supabase-setup.sql. Safe to run again.
-- =====================================================================

alter table public.profiles add column if not exists avatar_url text;
alter table public.profiles add column if not exists vehicle_year int;

-- Private details only the driver (and you, in the dashboard) can see
create table if not exists public.driver_applications (
  id uuid primary key references public.profiles(id) on delete cascade,
  legal_name text not null,
  phone text not null,
  date_of_birth date not null,
  license_number text not null,
  license_state text not null,
  license_expiry date not null,
  vehicle_year int not null,
  license_front_path text not null,
  license_back_path text not null,
  registration_path text not null,
  insurance_path text not null,
  background_check_consent boolean not null default false,
  consent_at timestamptz,
  submitted_at timestamptz not null default now(),
  reviewer_notes text
);
alter table public.driver_applications enable row level security;
drop policy if exists "see my own application" on public.driver_applications;
create policy "see my own application" on public.driver_applications for select to authenticated
  using (id = auth.uid());
revoke insert, update, delete on public.driver_applications from anon, authenticated;
revoke all on public.driver_applications from anon;

-- Storage: private driver documents, public profile photos
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('driver-docs', 'driver-docs', false, 10485760, array['image/jpeg', 'image/png', 'image/heic'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', true, 5242880, array['image/jpeg', 'image/png'])
on conflict (id) do update set public = true, file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "driver docs: upload own" on storage.objects;
create policy "driver docs: upload own" on storage.objects for insert to authenticated
  with check (bucket_id = 'driver-docs' and (storage.foldername(name))[1] = (select auth.uid()::text));
drop policy if exists "driver docs: read own" on storage.objects;
create policy "driver docs: read own" on storage.objects for select to authenticated
  using (bucket_id = 'driver-docs' and (storage.foldername(name))[1] = (select auth.uid()::text));
drop policy if exists "driver docs: replace own" on storage.objects;
create policy "driver docs: replace own" on storage.objects for update to authenticated
  using (bucket_id = 'driver-docs' and (storage.foldername(name))[1] = (select auth.uid()::text));

drop policy if exists "avatars: upload own" on storage.objects;
create policy "avatars: upload own" on storage.objects for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid()::text));
drop policy if exists "avatars: read own" on storage.objects;
create policy "avatars: read own" on storage.objects for select to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid()::text));
drop policy if exists "avatars: replace own" on storage.objects;
create policy "avatars: replace own" on storage.objects for update to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid()::text));

-- Submitting the application (the server checks everything)
create or replace function public.submit_driver_application(
  p_legal_name text, p_phone text, p_dob date,
  p_license_number text, p_license_state text, p_license_expiry date,
  p_vehicle_year int, p_make text, p_color text, p_plate text,
  p_avatar_path text, p_license_front text, p_license_back text,
  p_registration text, p_insurance text, p_consent boolean
) returns void
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); mine text;
begin
  if uid is null then raise exception 'Please sign in first'; end if;
  mine := uid::text || '/';
  if coalesce(trim(p_legal_name), '') = '' or coalesce(trim(p_phone), '') = ''
     or coalesce(trim(p_license_number), '') = '' or coalesce(trim(p_license_state), '') = ''
     or coalesce(trim(p_make), '') = '' or coalesce(trim(p_color), '') = '' or coalesce(trim(p_plate), '') = '' then
    raise exception 'Please fill in every field';
  end if;
  if p_dob is null or p_dob > (current_date - interval '21 years')::date then
    raise exception 'Drivers must be at least 21 years old';
  end if;
  if p_license_expiry is null or p_license_expiry < current_date then
    raise exception 'Your driver''s license has expired';
  end if;
  if p_vehicle_year is null or p_vehicle_year < extract(year from current_date)::int - 20
     or p_vehicle_year > extract(year from current_date)::int + 1 then
    raise exception 'Please enter a valid vehicle year';
  end if;
  if not coalesce(p_consent, false) then
    raise exception 'Please agree to the background check';
  end if;
  if left(p_avatar_path, length(mine)) <> mine or left(p_license_front, length(mine)) <> mine
     or left(p_license_back, length(mine)) <> mine or left(p_registration, length(mine)) <> mine
     or left(p_insurance, length(mine)) <> mine then
    raise exception 'Please upload all photos again';
  end if;

  insert into public.driver_applications as a (
    id, legal_name, phone, date_of_birth, license_number, license_state, license_expiry, vehicle_year,
    license_front_path, license_back_path, registration_path, insurance_path,
    background_check_consent, consent_at, submitted_at)
  values (uid, trim(p_legal_name), trim(p_phone), p_dob, upper(trim(p_license_number)), upper(trim(p_license_state)),
    p_license_expiry, p_vehicle_year, p_license_front, p_license_back, p_registration, p_insurance,
    true, now(), now())
  on conflict (id) do update set
    legal_name = excluded.legal_name, phone = excluded.phone, date_of_birth = excluded.date_of_birth,
    license_number = excluded.license_number, license_state = excluded.license_state,
    license_expiry = excluded.license_expiry, vehicle_year = excluded.vehicle_year,
    license_front_path = excluded.license_front_path, license_back_path = excluded.license_back_path,
    registration_path = excluded.registration_path, insurance_path = excluded.insurance_path,
    background_check_consent = true, consent_at = now(), submitted_at = now();

  update public.profiles
     set car_make = trim(p_make), car_color = trim(p_color), plate = upper(trim(p_plate)),
         vehicle_year = p_vehicle_year, avatar_url = p_avatar_path,
         driver_status = case when driver_status in ('none', 'pending') then 'pending' else driver_status end
   where id = uid;
end $$;

revoke execute on function public.submit_driver_application(text, text, date, text, text, date, int, text, text, text,
  text, text, text, text, text, boolean) from public, anon;
grant execute on function public.submit_driver_application(text, text, date, text, text, date, int, text, text, text,
  text, text, text, text, text, boolean) to authenticated;

-- Riders see the driver's photo and car year on the driver card
drop function if exists public.get_driver_card(uuid);
create function public.get_driver_card(p_driver uuid)
returns table (name text, car_make text, car_color text, plate text, rating numeric, trips bigint,
               avatar_url text, vehicle_year int)
language sql stable security definer set search_path = public as $$
  select p.name, p.car_make, p.car_color, p.plate,
         coalesce(round(avg(r.rider_rating), 2), 5.00),
         count(r.id) filter (where r.status = 'completed'),
         p.avatar_url, p.vehicle_year
    from public.profiles p
    left join public.rides r on r.driver_id = p.id
   where p.id = p_driver
   group by p.id;
$$;
revoke execute on function public.get_driver_card(uuid) from public, anon;
grant execute on function public.get_driver_card(uuid) to authenticated;

-- The old short form can no longer be used to apply
revoke execute on function public.apply_to_drive(text, text, text) from public, anon, authenticated;

-- Anyone can set their own profile photo. If an approved driver changes it,
-- they go back to review so the photo always matches the person driving.
create or replace function public.set_my_photo(p_path text) returns text
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); st text;
begin
  if uid is null then raise exception 'Please sign in first'; end if;
  if p_path is null or left(p_path, length(uid::text) + 1) <> uid::text || '/' then
    raise exception 'Please choose the photo again';
  end if;
  update public.profiles
     set avatar_url = p_path,
         driver_status = case when driver_status = 'approved' then 'pending' else driver_status end
   where id = uid
  returning driver_status into st;
  return st;
end $$;
revoke execute on function public.set_my_photo(text) from public, anon;
grant execute on function public.set_my_photo(text) to authenticated;
