-- Sample import from the old SQL Server system. The old structure is invented: see README.md.
\set QUIET on
begin;
set search_path = solmare;

-- 1. Load every file as plain text.
create temp table old_customers (id text, name text, email text, phone text, country text, is_owner text);
create temp table old_villas (id text, name text, town text, street text, lat text, lng text, bedrooms text, bathrooms text, max_guests text, rate text, owner_id text);
create temp table old_bookings (id text, villa_id text, customer_id text, guests text, arrival text, departure text, status text);
\copy old_customers from 'customers.csv' csv header
\copy old_villas from 'villas.csv' csv header
\copy old_bookings from 'bookings.csv' csv header

create temp table rejected (source text, id text, reason text);
create temp table new_ids (source text, old_id text, id uuid, primary key (source, old_id));

-- 2. Contacts. Customers with the same email become one person.
with people as (select lower(email) as email, gen_random_uuid() as id from old_customers where email like '%@%' group by lower(email))
insert into new_ids select 'customer', c.id, p.id from old_customers c join people p on p.email = lower(c.email);
insert into rejected select 'customer', id, 'no usable email' from old_customers where email is null or email not like '%@%';

insert into contacts (id, name, kind, email, phone, country)
select distinct on (n.id) n.id, c.name, case when c.is_owner = '1' then 'OWNER' else 'GUEST' end, lower(c.email), coalesce(c.phone, ''), c.country
from old_customers c join new_ids n on n.source = 'customer' and n.old_id = c.id
order by n.id, c.id::int;

-- 3. Villas. MONEY becomes whole cents.
insert into new_ids select 'villa', id, gen_random_uuid() from old_villas;
insert into villas (id, name, place, address, latitude, longitude, bedrooms, bathrooms, max_guests, nightly_cents, owner_id)
select n.id, v.name, v.town, v.street, v.lat::float8, v.lng::float8, v.bedrooms::int, v.bathrooms::int, v.max_guests::int, round(v.rate::numeric * 100), o.id
from old_villas v join new_ids n on n.source = 'villa' and n.old_id = v.id join new_ids o on o.source = 'customer' and o.old_id = v.owner_id;

-- 4. Bookings, one at a time, so one bad row does not stop the rest. The table's own rules decide.
do $$
declare b record; concierge uuid;
begin
    select id into concierge from staff where active order by role = 'CONCIERGE' desc limit 1;
    if concierge is null then raise exception 'Create a staff account first. Every trip needs a concierge.'; end if;
    for b in select o.*, v.id as villa, c.id as guest from old_bookings o
             left join new_ids v on v.source = 'villa' and v.old_id = o.villa_id
             left join new_ids c on c.source = 'customer' and c.old_id = o.customer_id order by o.id::int loop
        begin
            insert into trips (villa_id, guest_id, concierge_id, party_size, start_date, end_date, arrives, departs, status, notes)
            values (b.villa, b.guest, concierge, b.guests::int, b.arrival::date, b.departure::date, b.arrival::time, b.departure::time,
                    case b.status when '3' then 'COMPLETED' when '4' then 'CANCELLED' else 'ENQUIRY' end, 'Old booking ' || b.id);
        exception
            when exclusion_violation then insert into rejected values ('booking', b.id, 'overlaps another booking of this villa');
            when not_null_violation then insert into rejected values ('booking', b.id, 'its villa or customer was not found');
            when check_violation then insert into rejected values ('booking', b.id, 'the departure is not after the arrival, or there are no guests');
        end;
    end loop;
end $$;

-- 5. Figures to compare with SQL Server.
\echo Old and new rows
select 'customers' as what, (select count(*) from old_customers) as old, (select count(distinct id) from new_ids where source = 'customer') as new
union all select 'villas', (select count(*) from old_villas), (select count(*) from new_ids where source = 'villa')
union all select 'bookings', (select count(*) from old_bookings), (select count(*) from trips where notes like 'Old booking %');
\echo Rejected rows
select * from rejected order by source, id::int;
commit;
