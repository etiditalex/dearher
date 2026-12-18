alter table public.dh_users add column if not exists google_sub text;
create unique index if not exists dh_google_subject on public.dh_users(google_sub);
