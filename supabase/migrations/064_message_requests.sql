begin;
create table public.message_requests(sender_id uuid not null references auth.users on delete cascade,recipient_id uuid not null references auth.users on delete cascade,body text not null check(char_length(trim(body)) between 1 and 500),status text not null default 'pending' check(status in ('pending','accepted','declined')),created_at timestamptz not null default now(),primary key(sender_id,recipient_id),check(sender_id<>recipient_id));
alter table public.message_requests enable row level security;
revoke all on public.message_requests from anon,authenticated;
grant select on public.message_requests to authenticated;
create policy request_read on public.message_requests for select to authenticated using(auth.uid() in(sender_id,recipient_id) and not public.social_blocked(case when sender_id=auth.uid() then recipient_id else sender_id end));
create index on public.message_requests(recipient_id,status,created_at desc);
create function public.can_start_dm(peer uuid) returns boolean language sql stable security definer set search_path='' as $$
select auth.uid() is not null and peer<>auth.uid() and not public.social_blocked(peer) and public.player_privacy_allows(peer,'messages') and (
exists(select 1 from public.social_messages m where (m.sender_id=auth.uid() and m.recipient_id=peer) or (m.recipient_id=auth.uid() and m.sender_id=peer))
or exists(select 1 from public.message_requests r where r.status='accepted' and ((r.sender_id=auth.uid() and r.recipient_id=peer) or (r.recipient_id=auth.uid() and r.sender_id=peer)))
or exists(select 1 from public.social_follows f where f.follower_id=peer and f.following_id=auth.uid()));
$$;
create policy request_gate on public.social_messages as restrictive for insert to authenticated with check(public.can_start_dm(recipient_id));
create function public.request_dm(peer uuid,intro text) returns void language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null or peer=auth.uid() or public.social_blocked(peer) or not public.player_privacy_allows(peer,'messages') or not exists(select 1 from public.profiles where user_id=peer and is_public and username is not null) or not exists(select 1 from public.profiles where user_id=auth.uid() and username is not null) then raise exception 'Recipient unavailable'; end if;
 perform pg_advisory_xact_lock(hashtextextended(auth.uid()::text,0));
 if (select count(*) from public.message_requests where sender_id=auth.uid() and created_at>now()-interval '24 hours')>=20 then raise exception 'Daily request limit reached'; end if;
 insert into public.message_requests(sender_id,recipient_id,body) values(auth.uid(),peer,trim(intro));
end $$;
create function public.respond_dm_request(peer uuid,accept_request boolean) returns void language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null or public.social_blocked(peer) then raise exception 'Request unavailable'; end if;
 update public.message_requests set status=case when accept_request then 'accepted' else 'declined' end where sender_id=peer and recipient_id=auth.uid() and status='pending';
 if not found then raise exception 'Request unavailable'; end if;
end $$;
revoke all on function public.can_start_dm(uuid),public.request_dm(uuid,text),public.respond_dm_request(uuid,boolean) from public;
grant execute on function public.can_start_dm(uuid),public.request_dm(uuid,text),public.respond_dm_request(uuid,boolean) to authenticated;
notify pgrst,'reload schema';
commit;
