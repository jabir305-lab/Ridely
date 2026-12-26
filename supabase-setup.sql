-- =====================================================================
-- Ridely database setup
-- Paste ALL of this into Supabase > SQL Editor > New query, then tap Run.
-- Safe to run again: it updates what's already there.
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------- Settings (edit any time in Table Editor > app_settings) ----------
-- Driver minimums are Seattle's 2026 TNC rates. Update them each January.
create table if not exists public.app_settings (
  id int primary key default 1 check (id = 1),
  commission numeric not null default 0.15,     -- Ridely's share of the fare (15%)
  per_mile numeric not null default 1.63,       -- minimum driver pay per mile
  per_minute numeric not null default 0.70,     -- minimum driver pay per minute
  min_trip numeric not null default 6.12,       -- minimum driver pay per trip
  xl_multiplier numeric not null default 1.35,  -- XL drivers earn 35% more
  black_multiplier numeric not null default 1.8 -- Black drivers earn 80% more
);
insert into public.app_settings (id) values (1) on conflict (id) do nothing;

-- ---------- People ----------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  name text not null default '',
  driver_status text not null default 'none'
    check (driver_status in ('none', 'pending', 'approved', 'suspended')),
  vehicle_class text not null default 'standard'
    check (vehicle_class in ('standard', 'xl', 'black')),
  car_make text,
  car_color text,
  plate text,
  online boolean not null default false,
  lat double precision,
  lng double precision,
  location_at timestamptz,
  created_at timestamptz not null default now()
);

-- ---------- Rides ----------
create table if not exists public.rides (
  id uuid primary key default gen_random_uuid(),
  rider_id uuid references public.profiles(id) on delete set null,
  driver_id uuid references public.profiles(id) on delete set null,
  status text not null default 'requested'
    check (status in ('requested', 'accepted', 'arrived', 'ontrip', 'completed', 'cancelled')),
  ride_type text not null check (ride_type in ('standard', 'xl', 'black')),
  pickup_lat double precision not null,
  pickup_lng double precision not null,
  pickup_label text,
  dest_lat double precision not null,
  dest_lng double precision not null,
  dest_label text,
  est_miles numeric,
  est_minutes int,
  fare numeric,
  driver_pay numeric,
  platform_fee numeric,
  tip numeric not null default 0,
  rider_rating int check (rider_rating between 1 and 5),
  cancelled_by text,
  created_at timestamptz not null default now(),
  accepted_at timestamptz,
  completed_at timestamptz
);
create index if not exists rides_status_idx on public.rides (status);
create index if not exists rides_rider_idx on public.rides (rider_id);
create index if not exists rides_driver_idx on public.rides (driver_id);

-- ---------- New sign-ups get a profile automatically ----------
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id) values (new.id) on conflict (id) do nothing;
  return new;
end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------- Pricing ----------
create or replace function public.trip_estimate(plat float8, plng float8, dlat float8, dlng float8,
  out miles numeric, out minutes int)
language plpgsql immutable as $$
declare d float8;
begin
  d := 2 * 3958.8 * asin(sqrt(
        power(sin(radians(dlat - plat) / 2), 2)
      + cos(radians(plat)) * cos(radians(dlat)) * power(sin(radians(dlng - plng) / 2), 2)));
  miles := round(greatest(0.3, d * 1.3)::numeric, 2);   -- 1.3 = road distance factor
  minutes := greatest(4, round(miles * 2.4 + 2)::int);
end $$;

create or replace function public.price_trip(p_type text, p_miles numeric, p_minutes int,
  out fare numeric, out driver_pay numeric, out platform_fee numeric)
language plpgsql stable as $$
declare s public.app_settings; mult numeric;
begin
  select * into s from public.app_settings where id = 1;
  mult := case p_type when 'xl' then s.xl_multiplier when 'black' then s.black_multiplier else 1 end;
  driver_pay := round(greatest(s.min_trip, s.per_mile * p_miles + s.per_minute * p_minutes) * mult, 2);
  fare := round(driver_pay / (1 - s.commission), 2);
  platform_fee := fare - driver_pay;
end $$;

create or replace function public.get_quotes(plat float8, plng float8, dlat float8, dlng float8)
returns table (ride_type text, fare numeric, driver_pay numeric, platform_fee numeric, miles numeric, minutes int)
language plpgsql stable as $$
declare e record; p record; t text;
begin
  select * into e from public.trip_estimate(plat, plng, dlat, dlng);
  foreach t in array array['standard', 'xl', 'black'] loop
    select * into p from public.price_trip(t, e.miles, e.minutes);
    ride_type := t; fare := p.fare; driver_pay := p.driver_pay; platform_fee := p.platform_fee;
    miles := e.miles; minutes := e.minutes;
    return next;
  end loop;
end $$;

-- ---------- Requesting a ride (price is always set by the server) ----------
create or replace function public.rides_before_insert() returns trigger
language plpgsql security definer set search_path = public as $$
declare e record; p record;
begin
  if auth.uid() is null then raise exception 'Please sign in first'; end if;
  -- clear out this rider's old unanswered requests
  update public.rides set status = 'cancelled', cancelled_by = 'timeout'
   where rider_id = auth.uid() and status = 'requested' and created_at < now() - interval '10 minutes';
  if exists (select 1 from public.rides where rider_id = auth.uid()
             and status in ('requested', 'accepted', 'arrived', 'ontrip')) then
    raise exception 'You already have a ride in progress';
  end if;
  new.rider_id := auth.uid();
  new.driver_id := null;
  new.status := 'requested';
  new.tip := 0;
  new.rider_rating := null;
  new.cancelled_by := null;
  new.created_at := now();
  new.accepted_at := null;
  new.completed_at := null;
  select * into e from public.trip_estimate(new.pickup_lat, new.pickup_lng, new.dest_lat, new.dest_lng);
  select * into p from public.price_trip(new.ride_type, e.miles, e.minutes);
  new.est_miles := e.miles;
  new.est_minutes := e.minutes;
  new.fare := p.fare;
  new.driver_pay := p.driver_pay;
  new.platform_fee := p.platform_fee;
  return new;
end $$;
drop trigger if exists rides_before_insert on public.rides;
create trigger rides_before_insert before insert on public.rides
  for each row execute function public.rides_before_insert();

-- ---------- Driver actions ----------
create or replace function public.apply_to_drive(p_make text, p_color text, p_plate text) returns void
language plpgsql security definer set search_path = public as $$
begin
  update public.profiles
     set car_make = p_make, car_color = p_color, plate = upper(p_plate),
         driver_status = case when driver_status = 'none' then 'pending' else driver_status end
   where id = auth.uid();
end $$;

create or replace function public.accept_ride(p_ride uuid) returns public.rides
language plpgsql security definer set search_path = public as $$
declare me public.profiles; r public.rides;
begin
  select * into me from public.profiles where id = auth.uid();
  if me.id is null or me.driver_status <> 'approved' then
    raise exception 'Your driver account is not approved yet';
  end if;
  if exists (select 1 from public.rides where driver_id = me.id and status in ('accepted', 'arrived', 'ontrip')) then
    raise exception 'Finish your current trip first';
  end if;
  update public.rides
     set driver_id = me.id, status = 'accepted', accepted_at = now()
   where id = p_ride and status = 'requested' and rider_id is distinct from me.id
     and (ride_type = 'standard' or ride_type = me.vehicle_class)
  returning * into r;
  if r.id is null then raise exception 'This ride is no longer available'; end if;
  return r;
end $$;

create or replace function public.driver_update_ride(p_ride uuid, p_status text) returns public.rides
language plpgsql security definer set search_path = public as $$
declare r public.rides;
begin
  update public.rides
     set status = p_status,
         completed_at = case when p_status = 'completed' then now() else completed_at end
   where id = p_ride and driver_id = auth.uid()
     and ((p_status = 'arrived' and status = 'accepted')
       or (p_status = 'ontrip' and status in ('accepted', 'arrived'))
       or (p_status = 'completed' and status = 'ontrip'))
  returning * into r;
  if r.id is null then raise exception 'Could not update this ride'; end if;
  return r;
end $$;

-- ---------- Rider and driver actions ----------
create or replace function public.cancel_ride(p_ride uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  update public.rides
     set status = 'cancelled',
         cancelled_by = case when rider_id = auth.uid() then 'rider' else 'driver' end
   where id = p_ride and (rider_id = auth.uid() or driver_id = auth.uid())
     and status in ('requested', 'accepted', 'arrived');
end $$;

create or replace function public.rate_ride(p_ride uuid, p_rating int, p_tip numeric) returns void
language plpgsql security definer set search_path = public as $$
begin
  update public.rides
     set rider_rating = greatest(1, least(5, p_rating)),
         tip = greatest(0, least(coalesce(p_tip, 0), 200))
   where id = p_ride and rider_id = auth.uid() and status = 'completed';
end $$;

create or replace function public.get_driver_card(p_driver uuid)
returns table (name text, car_make text, car_color text, plate text, rating numeric, trips bigint)
language sql stable security definer set search_path = public as $$
  select p.name, p.car_make, p.car_color, p.plate,
         coalesce(round(avg(r.rider_rating), 2), 5.00),
         count(r.id) filter (where r.status = 'completed')
    from public.profiles p
    left join public.rides r on r.driver_id = p.id
   where p.id = p_driver
   group by p.id;
$$;

create or replace function public.delete_my_account() returns void
language plpgsql security definer set search_path = public, auth as $$
begin
  delete from auth.users where id = auth.uid();
end $$;

-- ---------- Security rules ----------
alter table public.app_settings enable row level security;
alter table public.profiles enable row level security;
alter table public.rides enable row level security;

drop policy if exists "settings readable" on public.app_settings;
create policy "settings readable" on public.app_settings for select to authenticated using (true);

drop policy if exists "profiles readable" on public.profiles;
create policy "profiles readable" on public.profiles for select to authenticated using (true);
drop policy if exists "own profile update" on public.profiles;
create policy "own profile update" on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

-- people may only change these fields on their own profile (not their driver approval)
revoke insert, update, delete on public.profiles from anon, authenticated;
grant update (name, car_make, car_color, plate, online, lat, lng, location_at) on public.profiles to authenticated;

drop policy if exists "request a ride" on public.rides;
create policy "request a ride" on public.rides for insert to authenticated
  with check (rider_id = auth.uid());
drop policy if exists "see my rides and open requests" on public.rides;
create policy "see my rides and open requests" on public.rides for select to authenticated using (
  rider_id = auth.uid() or driver_id = auth.uid()
  or (status = 'requested' and exists (
        select 1 from public.profiles p
         where p.id = auth.uid() and p.driver_status = 'approved' and p.online))
);
revoke update, delete on public.rides from anon, authenticated;
revoke all on public.app_settings from anon;

-- only signed-in people can call Ridely's functions
revoke execute on function public.get_quotes(float8, float8, float8, float8),
  public.apply_to_drive(text, text, text), public.accept_ride(uuid),
  public.driver_update_ride(uuid, text), public.cancel_ride(uuid),
  public.rate_ride(uuid, int, numeric), public.get_driver_card(uuid),
  public.delete_my_account() from public, anon;
grant execute on function public.get_quotes(float8, float8, float8, float8),
  public.apply_to_drive(text, text, text), public.accept_ride(uuid),
  public.driver_update_ride(uuid, text), public.cancel_ride(uuid),
  public.rate_ride(uuid, int, numeric), public.get_driver_card(uuid),
  public.delete_my_account() to authenticated;

-- tidy-ups from Supabase's security check
alter function public.trip_estimate(float8, float8, float8, float8) set search_path = public;
alter function public.price_trip(text, numeric, int) set search_path = public;
alter function public.get_quotes(float8, float8, float8, float8) set search_path = public;
revoke execute on function public.handle_new_user(), public.rides_before_insert() from public, anon, authenticated;
