do $clubs$
declare item record; cid uuid;
begin
perform pg_advisory_xact_lock(hashtext('https://www.femebal.com/tournament-tracker/RUdVX3Rkd1Y='));
for item in
 select distinct team_id, case data->>'club_original' when 'C.A. Boca Juniors' then 'Boca Juniors' else data->>'club_original' end as name
 from public.ida_femebal_scorers where source_url='https://www.femebal.com/tournament-tracker/RUdVX3Rkd1Y='
loop
 cid:=(select id from public.ida_clubs where lower(name)=lower(item.name) and country='Argentina');
 if cid is null then
 insert into public.ida_clubs(name,country) values(item.name,'Argentina') returning id into cid;
 end if;
 update public.ida_teams set club_id=cid where id=item.team_id and club_id is null;
 if not exists(select 1 from public.ida_teams where id=item.team_id and club_id=cid) then raise exception 'Club mismatch'; end if;
end loop;
end $clubs$;
select count(distinct club_id) clubs,count(distinct team_id) teams,count(*) scorers from public.ida_femebal_scorers f join public.ida_teams t on t.id=f.team_id where source_url='https://www.femebal.com/tournament-tracker/RUdVX3Rkd1Y=';