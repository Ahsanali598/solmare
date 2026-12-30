-- btree_gist lets one constraint compare a villa id and a date range together.
create extension if not exists btree_gist;

create table staff (
    id                  uuid primary key default gen_random_uuid(),
    name                text not null,
    email               text not null,
    role                text not null check (role in ('ADMIN', 'OPERATIONS', 'CONCIERGE')),
    password_hash       text,                                  -- null until the person sets a password
    active              boolean not null default true,
    last_sign_in        timestamptz,
    sessions_valid_from timestamptz not null default now()     -- older sessions are refused
);
create unique index staff_email on staff (lower(email));

create table password_links (
    token_hash text primary key,                               -- the link itself is never stored
    staff_id   uuid not null references staff on delete cascade,
    expires_at timestamptz not null
);

-- Keys are hashes, so this table holds no emails or addresses.
create table sign_in_attempts (
    account_key text not null,
    client_key  text not null,
    at          timestamptz not null default now()
);
create index sign_in_attempts_account on sign_in_attempts (account_key, at);
create index sign_in_attempts_client on sign_in_attempts (client_key, at);

create table contacts (
    id                     uuid primary key default gen_random_uuid(),
    name                   text not null,
    kind                   text not null check (kind in ('GUEST', 'OWNER', 'BOTH')),
    email                  text not null,
    phone                  text not null,
    country                text not null,
    notes                  text not null default '',
    id_document_encrypted  text,
    home_address_encrypted text,
    updated_at             timestamptz not null default now()
);
create unique index contacts_email on contacts (lower(email));

create table contact_preferences (
    contact_id uuid not null references contacts on delete cascade,
    position   smallint not null,
    preference text not null,
    primary key (contact_id, position)
);

create table villas (
    id            uuid primary key default gen_random_uuid(),
    name          text not null,
    place         text not null,
    address       text not null,
    latitude      double precision not null check (latitude between -90 and 90),
    longitude     double precision not null check (longitude between -180 and 180),
    description   text not null default '',
    bedrooms      smallint not null check (bedrooms > 0),
    bathrooms     smallint not null check (bathrooms > 0),
    max_guests    smallint not null check (max_guests > 0),
    nightly_cents bigint not null check (nightly_cents > 0),
    owner_id      uuid not null references contacts
);
create index villas_owner on villas (owner_id);

create table villa_photos (
    villa_id uuid not null references villas on delete cascade,
    position smallint not null,
    photo    text not null,
    primary key (villa_id, position)
);

create table amenities (
    id   uuid primary key default gen_random_uuid(),
    name text not null
);
create unique index amenities_name on amenities (lower(name));

create table villa_amenities (
    villa_id   uuid not null references villas on delete cascade,
    amenity_id uuid not null references amenities,
    position   smallint not null,
    primary key (villa_id, amenity_id)
);

-- An end date is the day the villa is free again, so stays may share a changeover day.
create table villa_closures (
    id         uuid primary key default gen_random_uuid(),
    villa_id   uuid not null references villas on delete cascade,
    start_date date not null,
    end_date   date not null,
    reason     text not null,
    check (end_date > start_date),
    constraint no_double_closure exclude using gist (villa_id with =, daterange(start_date, end_date) with &&)
);

create sequence trip_numbers start 2071;
create table trips (
    id           uuid primary key default gen_random_uuid(),
    number       integer not null unique default nextval('trip_numbers'),
    villa_id     uuid not null references villas,
    guest_id     uuid not null references contacts,
    concierge_id uuid not null references staff,
    party_size   smallint not null check (party_size > 0),
    start_date   date not null,
    end_date     date not null,
    arrives      time not null,
    departs      time not null,
    status       text not null default 'ENQUIRY' check (status in ('ENQUIRY', 'CONFIRMED', 'IN_HOUSE', 'COMPLETED', 'CANCELLED')),
    notes        text not null default '',
    check (end_date > start_date),
    -- The last word on double booking, even when two people save at the same moment.
    constraint no_double_booking exclude using gist (villa_id with =, daterange(start_date, end_date) with &&) where (status <> 'CANCELLED')
);
create index trips_guest on trips (guest_id);
create index trips_concierge on trips (concierge_id);
create index trips_start on trips (start_date);

create table trip_status_history (
    id       bigint generated always as identity primary key,
    trip_id  uuid not null references trips on delete cascade,
    status   text not null,
    at       timestamptz not null default now(),
    staff_id uuid references staff,
    note     text
);
create index trip_status_history_trip on trip_status_history (trip_id);

-- The price is copied here when a trip is saved, so later rule changes do not alter it.
create table trip_fee_lines (
    trip_id  uuid not null references trips on delete cascade,
    position smallint not null,
    label    text not null,
    detail   text not null,
    cents    bigint not null,
    primary key (trip_id, position)
);

create table vehicles (
    id         uuid primary key default gen_random_uuid(),
    name       text not null,
    type       text not null check (type in ('Car', 'Minibus', 'Boat', 'Buggy')),
    plate      text not null,
    seats      smallint not null check (seats > 0),
    in_service boolean not null default true
);
create unique index vehicles_plate on vehicles (lower(plate));

create table transfers (
    id         uuid primary key default gen_random_uuid(),
    trip_id    uuid not null references trips on delete cascade,
    vehicle_id uuid not null references vehicles,
    day        date not null,
    leaves     time not null,
    until      time not null,
    pickup     text not null,
    dropoff    text not null,
    check (until > leaves),
    constraint no_vehicle_clash exclude using gist (vehicle_id with =, tsrange(day + leaves, day + until) with &&)
);
create index transfers_trip on transfers (trip_id);

create table fee_rules (
    id     uuid primary key default gen_random_uuid(),
    name   text not null,
    kind   text not null check (kind in ('PERCENT', 'PER_STAY', 'PER_NIGHT', 'PER_GUEST_NIGHT')),
    amount bigint not null check (amount > 0 and (kind <> 'PERCENT' or amount <= 10000)),
    active boolean not null default true
);

-- Simulated payments only. There is no column for card details.
create table payments (
    id        uuid primary key default gen_random_uuid(),
    trip_id   uuid not null references trips,
    cents     bigint not null check (cents > 0),
    status    text not null check (status in ('SUCCEEDED', 'DECLINED', 'REFUNDED')),
    reference text not null unique,
    at        timestamptz not null default now(),
    staff_id  uuid references staff
);
create index payments_trip on payments (trip_id);

create table tasks (
    id       uuid primary key default gen_random_uuid(),
    title    text not null,
    detail   text not null default '',
    due_date date not null,
    due_time time not null,
    urgent   boolean not null default false,
    done     boolean not null default false
);
create index tasks_due on tasks (due_date);

create table feature_flags (
    key         text primary key,
    position    smallint not null,
    name        text not null,
    description text not null,
    is_on       boolean not null default true
);
insert into feature_flags (key, position, name, description) values
    ('trip-calendar', 1, 'Trip calendar', 'Every villa and stay, four weeks at a time.'),
    ('villa-map', 2, 'Villa map', 'Villa locations on Mapbox.'),
    ('transfers', 3, 'Transfers and vehicles', 'Vehicle list and transfer bookings.'),
    ('payments', 4, 'Test payments', 'Simulated payments and refunds. No real money moves.'),
    ('crm-sync', 5, 'CRM sync', 'Copies contacts to a simulated CRM.');

create table crm_sync_log (
    id         bigint generated always as identity primary key,
    contact_id uuid not null references contacts on delete cascade,
    at         timestamptz not null default now(),
    result     text not null check (result in ('SYNCED', 'FAILED')),
    detail     text not null
);
create index crm_sync_log_contact on crm_sync_log (contact_id);

create table audit_log (
    id       bigint generated always as identity primary key,
    at       timestamptz not null default now(),
    staff_id uuid references staff,                            -- null for the system itself
    action   text not null,
    subject  text not null,
    detail   text not null default ''
);
create function refuse_audit_change() returns trigger language plpgsql as $$
begin
    raise exception 'Audit entries cannot be changed';
end $$;
create trigger audit_log_append_only before update or delete on audit_log
    for each statement execute function refuse_audit_change();

-- Tables of Spring Session (postgresql schema from the library). They keep people signed in across restarts.
create table spring_session (
    primary_id            char(36) not null primary key,
    session_id            char(36) not null,
    creation_time         bigint not null,
    last_access_time      bigint not null,
    max_inactive_interval int not null,
    expiry_time           bigint not null,
    principal_name        varchar(100)
);
create unique index spring_session_ix1 on spring_session (session_id);
create index spring_session_ix2 on spring_session (expiry_time);
create index spring_session_ix3 on spring_session (principal_name);
create table spring_session_attributes (
    session_primary_id char(36) not null references spring_session (primary_id) on delete cascade,
    attribute_name     varchar(200) not null,
    attribute_bytes    bytea not null,
    primary key (session_primary_id, attribute_name)
);

create table sample_data_loads (loaded_on date not null);

-- Second lock behind the private schema: with no policies, only the owner (this app) can read or write.
do $$
declare t record;
begin
    for t in select tablename from pg_tables where schemaname = current_schema() and tablename <> 'flyway_schema_history' loop
        execute format('alter table %I enable row level security', t.tablename);
    end loop;
end $$;
