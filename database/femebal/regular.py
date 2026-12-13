"""Render historical SQL from verified 16-team regular groups and catalog JSONL."""
import json
import sys
from pathlib import Path

catalog_sql="""insert into public.ida_femebal_catalog(season,branch,division,title,source_url,season_id)
select x.*, (select distinct e.season_id from public.ida_results r join public.ida_events e on e.id=r.event_id where r.provider_id='femebal' and r.data->>'source_url'=x.source_url)
from jsonb_to_recordset('__ROWS__'::jsonb) x(season int,branch text,division text,title text,source_url text)
on conflict(season,branch,division,title) do update set source_url=coalesce(ida_femebal_catalog.source_url,excluded.source_url),season_id=coalesce(ida_femebal_catalog.season_id,excluded.season_id)
where (ida_femebal_catalog.source_url is null or ida_femebal_catalog.source_url=excluded.source_url)
and (ida_femebal_catalog.source_url is null and excluded.source_url is not null or ida_femebal_catalog.season_id is null and excluded.season_id is not null);
"""
match_sql="""do $history$
declare
 d jsonb := __JSON__::jsonb;
 u text:=d->>'source_url';
 title text; prefix text; club uuid; original text; cat public.ida_femebal_catalog%rowtype;
 sport uuid:=(select id from public.ida_sports where name='Handball');
 cid uuid; sid uuid; tid uuid; eid uuid; x jsonb; n text; k text; ts timestamp;
 meta jsonb:=jsonb_build_object('source_url',u,'mode','historical','source_updated',d->>'source_updated','scorer_scope',d->>'scorer_scope','source_audit',d->'audit');
begin
 select * into strict cat from public.ida_femebal_catalog where source_url=u and season=(d->>'season')::int;
 if cat.season_id is not null then
   if exists(select 1 from public.ida_results where data->>'source_url'=u and provider_id='femebal') then return; end if;
   raise exception 'Existing season requires review';
 end if;
 if cat.season<>2026 or jsonb_array_length(d->'matches')<>120 or jsonb_array_length(d->'standings')<>16 then raise exception 'Expected regular 2026 group'; end if;
 perform pg_advisory_xact_lock(hashtext('femebal-clubs'));
 title:='FEMEBAL · '||cat.title||' · '||cat.division||' · '||cat.branch;
 prefix:='femebal:'||cat.branch||':';
 insert into public.ida_providers(id,name,license_status) values('femebal','FEMEBAL','pending') on conflict do nothing;
 insert into public.ida_competitions(sport_id,name,country) values(sport,title,'Argentina') on conflict do nothing;
 select id into strict cid from public.ida_competitions where sport_id=sport and name=title and country='Argentina';
 insert into public.ida_seasons(competition_id,label) values(cid,'2026') on conflict do nothing;
 select id into strict sid from public.ida_seasons where competition_id=cid and label='2026';
 for x in select * from jsonb_array_elements(d->'standings') loop
 n:=x->>'team_original';
 tid:=coalesce((select distinct t.id from public.ida_teams t
 join public.ida_standings st on st.data->>'team_id'=t.id::text
 join public.ida_femebal_catalog fc on fc.season_id=st.season_id
 where fc.branch=cat.branch and st.provider_id='femebal' and st.data->>'team_original'=n),
 md5(prefix||n)::uuid);
 original:=regexp_replace(n,' [BCD]$','');
 if original='C.A. Boca Juniors' then original:='Boca Juniors'; end if;
 club:=(select id from public.ida_clubs where name=original and country='Argentina');
 if club is null then insert into public.ida_clubs(name,country) values(original,'Argentina') returning id into club; end if;
 insert into public.ida_teams(id,sport_id,name,club_id)
 values(tid,sport,n||' · '||cat.branch,club) on conflict(id) do nothing;
 insert into public.ida_standings(id,season_id,provider_id,data) values(md5(u||':table:'||n)::uuid,sid,'femebal',x||meta||jsonb_build_object('team_id',tid)) on conflict(id) do nothing;
 insert into public.ida_femebal_scorers(season_id,team_id,source_url,data)
 select sid,tid,u,a from jsonb_array_elements(d->'scorers') a where a->>'club_original'=regexp_replace(n,' [BCD]$','') on conflict do nothing;
 if exists(select 1 from public.ida_femebal_scorers where season_id=sid and team_id=tid) and (select sum((data->>'goals')::int) from public.ida_femebal_scorers where season_id=sid and team_id=tid) is distinct from (x->>'gf')::int then
   if u<>'https://www.femebal.com/tournament-tracker/RUdVX3VudlQ=' or
      (select sum((data->>'goals')::int) from public.ida_femebal_scorers where season_id=sid and team_id=tid)-(x->>'gf')::int
      is distinct from (case n when 'A.E. Goethe B' then -2 when 'VHC Juana Manso' then 20 when 'S.A.G. Polvorines D' then 23 else -999999 end)
   then raise exception 'Goals mismatch'; end if;
   update public.ida_standings set data=data||'{"scorer_goals_review":"pending"}'::jsonb
   where season_id=sid and data->>'team_id'=tid::text;
 end if;
 end loop;
 for x in select * from jsonb_array_elements(d->'matches') loop
 k:=concat_ws('|',x->>'round',x->>'home',x->>'away');
 eid:=md5(u||':'||k)::uuid;
 n:=x->>'date_original';
 ts:=make_date(2026,array_position(array['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'],lower(split_part(n,' ',2))),split_part(n,' ',1)::int)+split_part(n,' ',3)::time;
 if ts is null then raise exception 'Date'; end if;
 insert into public.ida_event_observations(sport,competition,event_date,source_url,source_event_key,payload,rights_status,review_status)
 values('Handball',title,ts::date,u,k,x||meta||jsonb_build_object('event_id',eid),'pending','pending') on conflict do nothing;
 insert into public.ida_events(id,season_id,starts_at,status) values(eid,sid,ts at time zone 'America/Argentina/Buenos_Aires','finished') on conflict(id) do nothing;
 insert into public.ida_results(id,event_id,provider_id,data) values(eid,eid,'femebal',x||meta) on conflict(id) do nothing;
 foreach n in array array['home','away'] loop
 insert into public.ida_event_participants(id,event_id,team_id,role,source_url) values(md5(eid::text||n)::uuid,eid,(select (st.data->>'team_id')::uuid from public.ida_standings st where st.season_id=sid and st.provider_id='femebal' and st.data->>'team_original'=x->>n),n,u) on conflict(id) do nothing;
 end loop;
 end loop;
 if (select count(*) from public.ida_results where data->>'source_url'=u)<>120 or (select count(*) from public.ida_femebal_scorers where source_url=u)<>jsonb_array_length(d->'scorers') or (select count(*) from public.ida_standings where data->>'source_url'=u)<>16 then raise exception 'Incomplete'; end if;
update public.ida_femebal_catalog set season_id=sid where source_url=u and season=cat.season;
end $history$;"""

def render(data):
    raw=json.dumps(data,ensure_ascii=False).replace("'","''")
    if "$history$" in raw or "\\" in raw:
        raise ValueError("Unsupported source text")
    if isinstance(data,list):
        return catalog_sql.replace("__ROWS__",raw)
    if not data.get("scorer_scope") or not data.get("source_updated"):
        raise ValueError("Require scorer scope and source timestamp")
    teams={s["team_original"] for s in data["standings"]}
    pairs={frozenset([m["home"],m["away"]]) for m in data["matches"]}
    if len(teams)!=16 or len(pairs)!=120 or any(len(p)!=2 or not p<=teams for p in pairs):
        raise ValueError("Expected complete round robin")
    for s in data["standings"]:
        delta=s["pj"]-s["pg"]-s["pe"]-s["pp"]
        if delta:
            if (data["source_url"],s["team_original"],delta,s["cp"])!=("https://www.femebal.com/tournament-tracker/RUdVX3VudlQ=","Municipalidad de Escobar",1,1):
                raise ValueError("Unexpected standings exception")
            s["losses_review"]="pending"
    raw=json.dumps(data,ensure_ascii=False).replace("'","''")
    for s in data["standings"]:
        name=s["team_original"]
        scores=[(m["home_score"],m["away_score"]) if m["home"]==name else
                (m["away_score"],m["home_score"]) for m in data["matches"] if name in (m["home"],m["away"])]
        if [sum(x>y for x,y in scores),sum(x==y for x,y in scores),sum(x for x,y in scores),sum(y for x,y in scores)]!=[s[k] for k in ["pg","pe","gf","gc"]]:
            raise ValueError(name)
    return match_sql.replace("__JSON__","'"+raw+"'")

if __name__=="__main__":
    for path in map(Path,sys.argv[1:]):
        text=path.read_text(encoding="utf8")
        print(render([json.loads(line) for line in text.splitlines()] if path.suffix==".jsonl" else json.loads(text)))
