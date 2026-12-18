
create table if not exists public.customers (
 id uuid primary key default gen_random_uuid(),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 full_name text not null check (char_length(full_name) between 2 and 120),
 email text not null unique check (email = lower(btrim(email)) and char_length(email) <= 254),
 phone text not null check (char_length(phone) between 7 and 40),
 booking_count integer not null default 0 check (booking_count >= 0)
);
create table if not exists public.bookings (
 id uuid primary key,
 created_at timestamptz not null default now(),
 customer_id uuid references public.customers(id),
 customer_name text not null check (char_length(customer_name) between 2 and 120),
 email text not null check (email = lower(btrim(email)) and char_length(email) <= 254),
 phone text not null check (char_length(phone) between 7 and 40),
 address text not null check (char_length(address) between 8 and 300),
 preferred_date date not null,
 service text not null check (service in ('standard','seal','full')),
 vehicle text not null check (vehicle in ('sedan','suv','truck')),
 estimated_price integer not null check (
   estimated_price = (case service when 'standard' then 125 when 'seal' then 175 else 349 end)
                   + (case vehicle when 'sedan' then 0 when 'suv' then 35 else 55 end)
 ),
 status text not null default 'pending' check (status in ('pending','confirmed','completed','cancelled')),
 notes text not null default '' check (char_length(notes) <= 1000)
);
create index if not exists bookings_created_idx on public.bookings(created_at desc);
create index if not exists bookings_preferred_date_idx on public.bookings(preferred_date);
create index if not exists bookings_email_idx on public.bookings(email);
create index if not exists bookings_customer_id_idx on public.bookings(customer_id);
-- Unverified requests may append history but never replace saved contact data.
create or replace function public.apex_record_customer()
returns trigger language plpgsql security definer set search_path = '' as $$
declare matched_id uuid;
begin
 insert into public.customers (full_name,email,phone,booking_count)
 values (new.customer_name,lower(btrim(new.email)),new.phone,1)
 on conflict (email) do update
 set updated_at=now(),booking_count=public.customers.booking_count+1
 returning id into matched_id;
 new.customer_id:=matched_id;
 return new;
end;
$$;
revoke all on function public.apex_record_customer() from public, anon, authenticated;
drop trigger if exists apex_booking_customer on public.bookings;
create trigger apex_booking_customer before insert on public.bookings
for each row execute function public.apex_record_customer();
alter table public.bookings enable row level security;
alter table public.customers enable row level security;
revoke all on public.bookings from public,anon,authenticated;
revoke all on public.customers from public,anon,authenticated;
grant usage on schema public to anon,authenticated;
grant insert on public.bookings to anon;
grant select,update on public.bookings to authenticated;
grant select on public.customers to authenticated;
drop policy if exists apex_booking_submit on public.bookings;
create policy apex_booking_submit on public.bookings for insert to anon with check (
 status='pending' and notes='' and customer_id is not null
 and preferred_date >= (now() at time zone 'America/New_York')::date
 and preferred_date <= (now() at time zone 'America/New_York')::date + 180
);
drop policy if exists apex_owner_bookings_select on public.bookings;
create policy apex_owner_bookings_select on public.bookings for select to authenticated
using ((select auth.jwt()->'app_metadata'->>'role')='owner');
drop policy if exists apex_owner_bookings_update on public.bookings;
create policy apex_owner_bookings_update on public.bookings for update to authenticated
using ((select auth.jwt()->'app_metadata'->>'role')='owner')
with check ((select auth.jwt()->'app_metadata'->>'role')='owner');
drop policy if exists apex_owner_customers_select on public.customers;
create policy apex_owner_customers_select on public.customers for select to authenticated
using ((select auth.jwt()->'app_metadata'->>'role')='owner');

-- One active request per contact, vehicle class, package, address and day.
create unique index if not exists apex_active_request on public.bookings
(email, preferred_date, vehicle, service, lower(btrim(address))) where status in ('pending','confirmed');
revoke update on public.bookings from authenticated;
grant update(status,notes,preferred_date) on public.bookings to authenticated;
revoke insert on public.bookings from anon;
grant insert(id,customer_name,email,phone,address,preferred_date,vehicle,service,estimated_price) on public.bookings to anon;
alter table public.bookings
 add column if not exists start_time time,
 add column if not exists revision integer not null default 0,
 add column if not exists final_price integer check(final_price between 0 and 99999),
 add column if not exists paid boolean not null default false;
grant update(start_time,revision,final_price,paid) on public.bookings to authenticated;
-- Reserve maximum package duration for a single crew.
do $$ begin
 if not exists(select from pg_constraint where conname='apex_schedule_overlap' and conrelid='public.bookings'::regclass) then
 alter table public.bookings add constraint apex_schedule_overlap exclude using gist (
 tsrange(preferred_date+start_time,preferred_date+start_time+
 (case service when 'standard' then interval '2 hours' when 'seal' then interval '3 hours' else interval '5 hours' end),'[)') with &&
 ) where (status='confirmed' and start_time is not null);
 end if;
end $$;
