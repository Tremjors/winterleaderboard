export type Division = 'MAIN' | 'DEV' | 'ACADEMY';
export type PlayerStatus = 'ACTIVE' | 'PROMOTION_ZONE' | 'PROBATION';

export interface Player {
  id: string;
  riot_id: string;
  division: Division;
  team_name: string | null;
  role: string | null;
  status: PlayerStatus;
  total_points: number;
  created_at: string;
}

export interface Tournament {
  id: string;
  name: string;
  event_type: string;
  event_date: string;
}

export interface PointLog {
  id: string;
  player_id: string;
  tournament_id: string | null;
  points_delta: number;
  reason: string;
  created_at: string;
  tournaments?: Tournament | null;
}
