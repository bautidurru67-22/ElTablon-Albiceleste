export interface StandingsRow { group_name?:string|null; team_name:string; position:number; played:number; won:number; drawn:number; lost:number; goals_for:number; goals_against:number; goal_diff:number; points:number }
export interface CompetitionTableResponse { sport:string; slug:string; competition:string; updated_at:string; rows:StandingsRow[] }
