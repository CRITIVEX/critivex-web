begin;
create function public.community_roster(g uuid) returns table(member_id uuid,username text,display_name text,role text) language sql stable security definer set search_path='' as $$
select m.user_id,p.username,p.display_name,m.role from public.gaming_community_members m left join public.profiles p on p.user_id=m.user_id where m.community_id=g and public.is_gaming_community_member(g) and not public.social_blocked(m.user_id) order by case m.role when 'owner' then 0 when 'moderator' then 1 else 2 end,m.joined_at limit 200;
$$;
create function public.manage_community_member(g uuid,member uuid,action text) returns void language plpgsql security definer set search_path='' as $$
declare actor_role text; target_role text;
begin
 if auth.uid() is null or member=auth.uid() then raise exception 'Invalid action'; end if;
 perform 1 from public.gaming_communities where id=g for update;
 select role into actor_role from public.gaming_community_members where community_id=g and user_id=auth.uid();
 select role into target_role from public.gaming_community_members where community_id=g and user_id=member;
 if actor_role is null or target_role is null or target_role='owner' then raise exception 'Not permitted'; end if;
 if action='remove' and (actor_role='owner' or (actor_role='moderator' and target_role='member')) then
 delete from public.gaming_community_members where community_id=g and user_id=member;
 elsif actor_role='owner' and action in ('promote','demote') then
 update public.gaming_community_members set role=case when action='promote' then 'moderator' else 'member' end where community_id=g and user_id=member;
 elsif actor_role='owner' and action='transfer' then
 update public.gaming_community_members set role='moderator' where community_id=g and user_id=auth.uid();
 update public.gaming_community_members set role='owner' where community_id=g and user_id=member;
 else raise exception 'Not permitted';
 end if;
end $$;
revoke all on function public.community_roster(uuid),public.manage_community_member(uuid,uuid,text) from public;
grant execute on function public.community_roster(uuid),public.manage_community_member(uuid,uuid,text) to authenticated;
notify pgrst,'reload schema';
commit;
