begin;
alter table public.gaming_communities add column rules_version integer not null default 0;
alter table public.gaming_community_members add column acknowledged_rules_version integer not null default 0;
create table public.gaming_community_rules(community_id uuid references public.gaming_communities on delete cascade,position integer check(position between 1 and 20),body text not null check(char_length(trim(body)) between 1 and 500),primary key(community_id,position));
alter table public.gaming_community_rules enable row level security;
revoke all on public.gaming_community_rules from anon,authenticated;
grant select on public.gaming_community_rules to anon,authenticated;
create policy rules_read on public.gaming_community_rules for select using(exists(select 1 from public.gaming_communities g where g.id=community_id));
create function public.save_community_rules(g uuid,rules text[]) returns void language plpgsql security definer set search_path='' as $$
begin
 perform 1 from public.gaming_communities where id=g for update;
 if not exists(select 1 from public.gaming_community_members where community_id=g and user_id=auth.uid() and role in ('owner','moderator')) then raise exception 'Not permitted'; end if;
 if rules is null or cardinality(rules)>20 or exists(select 1 from unnest(rules) r where r is null or char_length(trim(r)) not between 1 and 500) then raise exception 'Invalid rules'; end if;
 delete from public.gaming_community_rules where community_id=g;
 insert into public.gaming_community_rules select g,n::integer,trim(r) from unnest(rules) with ordinality as x(r,n);
 update public.gaming_communities set rules_version=rules_version+1 where id=g;
end $$;
create function public.acknowledge_community_rules(g uuid,version integer) returns void language plpgsql security definer set search_path='' as $$
begin
 perform 1 from public.gaming_communities where id=g and rules_version=version for update;
 if not found then raise exception 'Rules changed'; end if;
 update public.gaming_community_members set acknowledged_rules_version=version where community_id=g and user_id=auth.uid();
 if not found then raise exception 'Membership required'; end if;
end $$;
create function public.community_rules_acknowledged(g uuid) returns boolean language sql stable security definer set search_path='' as $$
select exists(select 1 from public.gaming_community_members m join public.gaming_communities c on c.id=m.community_id where c.id=g and m.user_id=auth.uid() and m.acknowledged_rules_version=c.rules_version);
$$;
revoke all on function public.save_community_rules(uuid,text[]),public.acknowledge_community_rules(uuid,integer),public.community_rules_acknowledged(uuid) from public;
grant execute on function public.save_community_rules(uuid,text[]),public.acknowledge_community_rules(uuid,integer),public.community_rules_acknowledged(uuid) to authenticated;
notify pgrst,'reload schema';
commit;
