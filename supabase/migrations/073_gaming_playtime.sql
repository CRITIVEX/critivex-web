begin;
create function public.my_gaming_playtime(as_of date default current_date) returns jsonb language sql stable security invoker set search_path='' as $$
with sessions as (select game_id,session_date,minutes from public.gaming_diary where user_id=auth.uid() and session_date<=as_of),
totals as (select coalesce(sum(minutes),0) total_minutes,count(*) sessions,count(distinct game_id) games,coalesce(sum(minutes) filter(where session_date>=as_of-6),0) weekly_minutes,coalesce(sum(minutes) filter(where session_date>=as_of-29),0) monthly_minutes from sessions),
ranked as (select game_id,sum(minutes) minutes,count(*) sessions from sessions group by game_id order by sum(minutes) desc,game_id limit 50),
daily as (select d::date AS "day",coalesce(sum(s.minutes),0) minutes from generate_series((as_of-29)::timestamp,as_of::timestamp,interval '1 day') d left join sessions s on s.session_date=d::date group by d)
select jsonb_build_object('totals',(select to_jsonb(t) from totals t),'games',coalesce((select jsonb_agg(jsonb_build_object('game_id',r.game_id,'title',g.title,'minutes',r.minutes,'sessions',r.sessions) order by r.minutes desc,r.game_id) from ranked r join public.games g on g.id=r.game_id),'[]'::jsonb),'daily',coalesce((select jsonb_agg(to_jsonb(d) order by d."day") from daily d),'[]'::jsonb));
$$;
revoke all on function public.my_gaming_playtime(date) from public;
grant execute on function public.my_gaming_playtime(date) to authenticated;
notify pgrst,'reload schema';
commit;
