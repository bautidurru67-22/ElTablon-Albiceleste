"""Render the immutable pilot as a single PostgreSQL transaction on stdout."""
import json
import sys
from pathlib import Path
from hashlib import sha256

raw = Path(sys.argv[1]).read_bytes()
if sha256(raw).hexdigest() != '640bad92484b2bfc1462c66df4c7c1ee559c0a86e5863f0179ac2d6babdf7a0e':
    raise SystemExit("Expected original artifact 16648466808")
payload = json.dumps(json.loads(raw), ensure_ascii=False, separators=(',', ':'))
sql = """do $pilot$
declare
 d jsonb := __JSON__::jsonb;
 u text:=d->>'source_url';
 title text:='FEMEBAL · Torneo Metropolitano Clausura Permanencia · Segunda División Masculina';
 sport uuid:=(select id from public.ida_sports where name='Handball');
 cid uuid; sid uuid; tid uuid; eid uuid; x jsonb; n text; k text; ts timestamp;
 meta jsonb:=jsonb_build_object('source_url',u,'mode','historical','run','49048438808');
begin
 if u is distinct from 'https://www.femebal.com/tournament-tracker/RUdVX3Rkd1Y=' or d->>'season' is distinct from '2026' or
 jsonb_array_length(d->'matches')<>120 or jsonb_array_length(d->'standings')<>16 or jsonb_array_length(d->'scorers')<>309 then raise exception 'Unexpected pilot'; end if;
 perform pg_advisory_xact_lock(hashtext(u));
 insert into public.ida_providers(id,name,license_status) values('femebal','FEMEBAL','pending') on conflict do nothing;
 insert into public.ida_competitions(sport_id,name,country) values(sport,title,'Argentina') on conflict do nothing;
 select id into strict cid from public.ida_competitions where sport_id=sport and name=title and country='Argentina';
 insert into public.ida_seasons(competition_id,label) values(cid,'2026') on conflict do nothing;
 select id into strict sid from public.ida_seasons where competition_id=cid and label='2026';
 for x in select * from jsonb_array_elements(d->'standings') loop
 n:=x->>'team_original';
 tid:=md5('femebal:2m:'||n)::uuid;
 insert into public.ida_teams(id,sport_id,name,club_id)
 values(tid,sport,case when n='Racing Club' then 'Racing Club A · Masculino' else n||' · Masculino' end,
 (select id from public.ida_clubs where country='Argentina' and name=regexp_replace(n,' [BC]$',''))) on conflict(id) do nothing;
 insert into public.ida_standings(id,season_id,provider_id,data) values(md5(u||':table:'||n)::uuid,sid,'femebal',x||meta||jsonb_build_object('team_id',tid)) on conflict(id) do nothing;
 insert into public.ida_femebal_scorers(season_id,team_id,source_url,data)
 select sid,tid,u,a from jsonb_array_elements(d->'scorers') a where a->>'club_original'=regexp_replace(n,' [BC]$','') on conflict do nothing;
 if (select sum((data->>'goals')::int) from public.ida_femebal_scorers where season_id=sid and team_id=tid) is distinct from (x->>'gf')::int then raise exception 'Goals mismatch'; end if;
 end loop;
 for x in select * from jsonb_array_elements(d->'matches') loop
 k:=concat_ws('|',x->>'round',x->>'home',x->>'away');
 eid:=md5(u||':'||k)::uuid;
 n:=x->>'date_original';
 ts:=make_date(2026,7+array_position(array['agosto','septiembre','octubre','noviembre'],split_part(n,' ',2)),split_part(n,' ',1)::int)+split_part(n,' ',3)::time;
 if ts is null then raise exception 'Date'; end if;
 insert into public.ida_event_observations(sport,competition,event_date,source_url,source_event_key,payload,rights_status,review_status)
 values('Handball',title,ts::date,u,k,x||meta||jsonb_build_object('event_id',eid),'pending','pending') on conflict do nothing;
 insert into public.ida_events(id,season_id,starts_at,status) values(eid,sid,ts at time zone 'America/Argentina/Buenos_Aires','finished') on conflict(id) do nothing;
 insert into public.ida_results(id,event_id,provider_id,data) values(eid,eid,'femebal',x||meta) on conflict(id) do nothing;
 foreach n in array array['home','away'] loop
 insert into public.ida_event_participants(id,event_id,team_id,role,source_url) values(md5(eid::text||n)::uuid,eid,md5('femebal:2m:'||(x->>n))::uuid,n,u) on conflict(id) do nothing;
 end loop;
 end loop;
 if (select count(*) from public.ida_results where data->>'source_url'=u)<>120 or (select count(*) from public.ida_femebal_scorers where source_url=u)<>309 or (select count(*) from public.ida_standings where data->>'source_url'=u)<>16 then raise exception 'Incomplete'; end if;
end $pilot$;"""
print(sql.replace('__JSON__', "'" + payload.replace("'", "''") + "'"))
