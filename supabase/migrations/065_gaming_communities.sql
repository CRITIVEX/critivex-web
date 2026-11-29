begin;
create table public.gaming_communities(id uuid primary key default gen_random_uuid(),slug text unique not null check(slug ~ '^[a-z0-9][a-z0-9-]{2,39}$'),name text not null check(char_length(trim(name)) between 3 and 80),description text not null default '' check(char_length(description)<=1000),visibility text not null default 'public' check(visibility in ('public','private')),created_at timestamptz not null default now());
create table public.gaming_community_members(community_id uuid references public.gaming_communities on delete cascade,user_id uuid references auth.users on delete cascade,role text not null default 'member' check(role in ('owner','moderator','member')),joined_at timestamptz not null default now(),primary key(community_id,user_id));
create unique index gaming_community_owner_idx on public.gaming_community_members(community_id) where role='owner';
create index gaming_community_user_idx on public.gaming_community_members(user_id,community_id);
alter table public.gaming_communities enable row level security;
alter table public.gaming_community_members enable row level security;
create function public.is_gaming_community_member(g uuid) returns boolean language sql stable security definer set search_path='' as $$select exists(select 1 from public.gaming_community_members where community_id=g and user_id=auth.uid())$$;
revoke all on function public.is_gaming_community_member(uuid) from public;
grant execute on function public.is_gaming_community_member(uuid) to anon,authenticated;
create policy community_read on public.gaming_communities for select using(visibility='public' or public.is_gaming_community_member(id));
create policy community_members_read on public.gaming_community_members for select to authenticated using(user_id=auth.uid());
revoke all on public.gaming_communities,public.gaming_community_members from anon,authenticated;
grant select on public.gaming_communities to anon,authenticated;
grant select on public.gaming_community_members to authenticated;
create function public.create_gaming_community(title text,handle text,about text,access_mode text) returns uuid language plpgsql security definer set search_path='' as $$
declare g uuid;
begin
 if auth.uid() is null or not exists(select 1 from public.profiles where user_id=auth.uid() and username is not null) then raise exception 'Profile required'; end if;
 perform pg_advisory_xact_lock(hashtextextended(auth.uid()::text,0));
 if (select count(*) from public.gaming_community_members where user_id=auth.uid() and role='owner')>=10 then raise exception 'Community limit reached'; end if;
 insert into public.gaming_communities(name,slug,description,visibility) values(trim(title),lower(trim(handle)),trim(about),access_mode) returning id into g;
 insert into public.gaming_community_members(community_id,user_id,role) values(g,auth.uid(),'owner');
 return g;
end $$;
create function public.join_gaming_community(g uuid) returns void language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null or not exists(select 1 from public.gaming_communities where id=g and visibility='public') then raise exception 'Community unavailable'; end if;
 insert into public.gaming_community_members(community_id,user_id) values(g,auth.uid()) on conflict do nothing;
end $$;
create function public.leave_gaming_community(g uuid) returns void language plpgsql security definer set search_path='' as $$
begin
 if exists(select 1 from public.gaming_community_members where community_id=g and user_id=auth.uid() and role='owner') then raise exception 'Owner must transfer ownership first'; end if;
 delete from public.gaming_community_members where community_id=g and user_id=auth.uid();
end $$;
revoke all on function public.create_gaming_community(text,text,text,text),public.join_gaming_community(uuid),public.leave_gaming_community(uuid) from public;
grant execute on function public.create_gaming_community(text,text,text,text),public.join_gaming_community(uuid),public.leave_gaming_community(uuid) to authenticated;
notify pgrst,'reload schema';
commit;
