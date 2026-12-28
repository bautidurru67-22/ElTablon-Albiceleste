export interface Fixture { id:string; competition_name:string; home_team:string; away_team:string; home_score:number|null; away_score:number|null; status:string; is_live:boolean; start_time:string|null; broadcasts?:string[] }
export interface GroupedFixtures { live:Fixture[]; upcoming:Fixture[]; finished:Fixture[] }
