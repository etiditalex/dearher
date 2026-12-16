begin;
create table public.dh_users(
 id uuid primary key, email text unique not null, name text not null,
 salt text not null, password text not null, plan text not null default 'free' check(plan in ('free','pending','premium')),
 joined bigint default floor(extract(epoch from now())*1000)
);
create table public.dh_sessions(token text primary key, uid uuid references public.dh_users on delete cascade, expires bigint not null);
create table public.dh_attempts(email text primary key,num int not null,expires bigint not null);
create table public.dh_recovery(uid uuid primary key references public.dh_users on delete cascade,digest text unique not null,expires bigint not null);
create table public.dh_events(id bigint generated always as identity primary key,actor text not null,member uuid references public.dh_users,action text not null,at bigint default floor(extract(epoch from now())*1000));
alter table public.dh_users enable row level security;
alter table public.dh_sessions enable row level security;
alter table public.dh_recovery enable row level security;
alter table public.dh_events enable row level security;
alter table public.dh_attempts enable row level security;
revoke all on public.dh_users,public.dh_sessions,public.dh_recovery,public.dh_events,public.dh_attempts from public,anon,authenticated;
grant select,insert,update,delete on public.dh_users,public.dh_sessions,public.dh_recovery,public.dh_events,public.dh_attempts to service_role;
create function public.dh_attempt(k text) returns int language plpgsql set search_path='' as $$
declare n int; ts bigint:=floor(extract(epoch from now())*1000);
begin
 delete from public.dh_attempts where expires<=ts;
 delete from public.dh_sessions where expires<=ts;
 insert into public.dh_attempts values(k,1,ts+900000)
 on conflict(email) do update set num=dh_attempts.num+1 returning num into n;
 return n;
end $$;
create function public.dh_review(member_id uuid,decision text,staff text) returns boolean language plpgsql set search_path='' as $$
begin
 if decision not in ('free','premium') then return false; end if;
 update public.dh_users set plan=decision where id=member_id and plan='pending';
 if not found then return false; end if;
 insert into public.dh_events(actor,member,action) values(staff,member_id,case when decision='premium' then 'Approved' else 'Declined' end);
 return true;
end $$;
create function public.dh_reset(code_hash text,new_salt text,new_hash text) returns boolean language plpgsql set search_path='' as $$
declare target uuid;
begin
 delete from public.dh_recovery where digest=code_hash and expires>extract(epoch from now())*1000 returning uid into target;
 if not found then return false; end if;
 update public.dh_users set salt=new_salt,password=new_hash where id=target;
 delete from public.dh_sessions where uid=target;
 return true;
end $$;
revoke execute on function public.dh_review(uuid,text,text),public.dh_attempt(text),public.dh_reset(text,text,text) from public,anon,authenticated;
grant execute on function public.dh_review(uuid,text,text),public.dh_attempt(text),public.dh_reset(text,text,text) to service_role;
commit;
begin;
create table public.dh_staff_sessions(token text primary key,expires bigint not null);
alter table public.dh_staff_sessions enable row level security;
revoke all on public.dh_staff_sessions from public,anon,authenticated;
grant select,insert,delete on public.dh_staff_sessions to service_role;
commit;
