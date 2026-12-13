create table public.ida_femebal_catalog (
 season integer not null, branch text not null check(branch in ('Masculino','Femenino')),
 division text not null, title text not null,
 category text not null default 'Mayores' check(category='Mayores'),
 catalog_url text not null default 'https://www.femebal.com/tournament-tracker/?noAdv=0',
 source_url text check(source_url like 'https://www.femebal.com/tournament-tracker/%'),
 season_id uuid references public.ida_seasons,
 observed_at timestamptz not null default now(),
 primary key(season,branch,division,title)
);
alter table public.ida_femebal_catalog enable row level security;
revoke all on public.ida_femebal_catalog from public,anon,authenticated;
create or replace function public.ida_femebal_history() returns setof jsonb language sql stable security definer set search_path='' as $$
select jsonb_build_object('branch',cat.branch,'division',cat.division,'scorer_scope',(select data->>'scorer_scope' from public.ida_standings where season_id=s.id and provider_id='femebal' limit 1),'competition',c.name,'season',s.label,'source',a.url,'imported',a.stamp,'mode','historical',
'matches',(select jsonb_agg(jsonb_build_object('id',e.id,'date',e.starts_at,'round',r.data->'round','home',r.data->'home','away',r.data->'away','home_score',r.data->'home_score','away_score',r.data->'away_score') order by e.starts_at) from public.ida_events e join public.ida_results r on r.event_id=e.id where e.season_id=s.id and r.provider_id='femebal' and r.data->>'source_url'=a.url),
'standings',(select jsonb_agg(t.data-'run' order by (t.data->>'position')::int) from public.ida_standings t where t.season_id=s.id and t.provider_id='femebal' and t.data->>'source_url'=a.url),
'scorers',(select jsonb_agg(f.data order by (f.data->>'rank')::int) from public.ida_femebal_scorers f where f.season_id=s.id and f.source_url=a.url))
from public.ida_seasons s join public.ida_competitions c on c.id=s.competition_id join public.ida_femebal_catalog cat on cat.season_id=s.id join
(select source_url url,max(observed_at) stamp from public.ida_event_observations where sport='Handball' group by source_url having count(*)=120 and bool_and(rights_status='allowed' and review_status='verified')) a on a.url=cat.source_url
where cat.source_url in ('https://www.femebal.com/tournament-tracker/RUdVX3Rkd1A=','https://www.femebal.com/tournament-tracker/RUdVX3Rkd1Q=','https://www.femebal.com/tournament-tracker/RUdVX3Rkd1Y=') and c.sport_id='22aec0df-e7a9-46e1-86fb-32fc1dcbd657'
$$;
revoke all on function public.ida_femebal_history() from public;
grant execute on function public.ida_femebal_history() to anon,authenticated;
select season,branch,count(*) catalog,count(distinct division) divisions,count(source_url) urls,count(season_id) linked,count(*) filter(where division='2º División') second_div,count(*) filter(where division='3º División') third_div from public.ida_femebal_catalog group by 1,2 order by 1,2;