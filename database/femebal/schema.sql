create table public.ida_femebal_scorers(
 season_id uuid not null references public.ida_seasons,
 team_id uuid not null references public.ida_teams,
 athlete_id uuid references public.ida_athletes,
 source_url text not null, data jsonb not null,
 name_original text generated always as (data->>'name_original') stored,
 observed_at timestamptz not null default now(),
 primary key(season_id,team_id,name_original),
 check ((data->>'goals')::int>=0));
alter table public.ida_femebal_scorers enable row level security;
revoke all on public.ida_femebal_scorers from anon, authenticated, public;
undefined