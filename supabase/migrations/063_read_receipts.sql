begin;
create table public.group_message_reads(message_id uuid references public.chat_group_messages on delete cascade,user_id uuid references auth.users on delete cascade,read_at timestamptz not null default now(),primary key(message_id,user_id));
alter table public.group_message_reads enable row level security;
revoke all on public.group_message_reads from anon,authenticated;
grant select on public.group_message_reads to authenticated;
create policy receipt_read on public.group_message_reads for select to authenticated using(not public.social_blocked(user_id) and exists(select 1 from public.chat_group_messages m where m.id=message_id));
create function public.mark_group_read(g uuid,ids uuid[]) returns void language sql security definer set search_path='' as $$
insert into public.group_message_reads(message_id,user_id)
select m.id,auth.uid() from public.chat_group_messages m where m.group_id=g and m.id=any(ids) and cardinality(ids)<=100 and public.is_chat_member(g) and m.sender_id<>auth.uid() and not public.social_blocked(m.sender_id)
on conflict do nothing;
$$;
create function public.mark_direct_read(peer uuid,ids uuid[]) returns void language sql security definer set search_path='' as $$
update public.social_messages set read_at=now() where recipient_id=auth.uid() and sender_id=peer and id=any(ids) and cardinality(ids)<=100 and read_at is null and not public.social_blocked(peer);
$$;
revoke all on function public.mark_group_read(uuid,uuid[]),public.mark_direct_read(uuid,uuid[]) from public;
grant execute on function public.mark_group_read(uuid,uuid[]),public.mark_direct_read(uuid,uuid[]) to authenticated;
notify pgrst,'reload schema';
commit;
