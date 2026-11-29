begin;
create table public.chat_typing(user_id uuid references auth.users on delete cascade,conversation_id uuid not null,is_group boolean not null,expires_at timestamptz not null,primary key(user_id,conversation_id,is_group));
alter table public.chat_typing enable row level security;
revoke all on public.chat_typing from anon,authenticated;
create function public.set_chat_typing(target uuid,group_chat boolean,typing boolean) returns void language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null then return; end if;
 if not typing then delete from public.chat_typing where user_id=auth.uid() and conversation_id=target and is_group=group_chat; return; end if;
 if group_chat then
 if not public.is_chat_member(target) then return; end if;
 else
 if target=auth.uid() or public.social_blocked(target) or not public.player_privacy_allows(target,'messages') or not exists(select 1 from public.social_messages m where (m.sender_id=auth.uid() and m.recipient_id=target) or (m.recipient_id=auth.uid() and m.sender_id=target)) then return; end if;
 end if;
 delete from public.chat_typing where user_id=auth.uid() and expires_at<now();
 insert into public.chat_typing values(auth.uid(),target,group_chat,now()+interval '6 seconds') on conflict(user_id,conversation_id,is_group) do update set expires_at=excluded.expires_at;
end $$;
create function public.chat_typing_count(target uuid,group_chat boolean) returns bigint language sql stable security definer set search_path='' as $$
select count(*) from public.chat_typing t where auth.uid() is not null and t.user_id<>auth.uid() and t.expires_at>now() and t.is_group=group_chat and not public.social_blocked(t.user_id) and
case when group_chat then t.conversation_id=target and public.is_chat_member(target) and exists(select 1 from public.chat_group_members m where m.group_id=target and m.user_id=t.user_id)
else t.user_id=target and t.conversation_id=auth.uid() end;
$$;
revoke all on function public.set_chat_typing(uuid,boolean,boolean),public.chat_typing_count(uuid,boolean) from public;
grant execute on function public.set_chat_typing(uuid,boolean,boolean),public.chat_typing_count(uuid,boolean) to authenticated;
notify pgrst,'reload schema';
commit;
