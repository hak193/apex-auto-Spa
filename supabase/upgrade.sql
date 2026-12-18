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
