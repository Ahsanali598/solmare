-- People may ask for an account. An admin approves it before they can sign in.
alter table staff add column awaiting_approval boolean not null default false;

create table sign_up_codes (
    id         bigint generated always as identity primary key,
    email_key  text not null,                                  -- hashes, as in sign_in_attempts
    client_key text not null,
    code_hash  text not null,
    tries      smallint not null default 0,
    created_at timestamptz not null default now()
);
create index sign_up_codes_email on sign_up_codes (email_key, created_at);
create index sign_up_codes_created on sign_up_codes (created_at);
alter table sign_up_codes enable row level security;
