export type Division = 'MAIN' | 'DEV' | 'ACADEMY';
export type PlayerStatus =
  | 'ACTIVE'
  | 'PROMOTION_ZONE'
  | 'PROBATION'
  | 'WAITLIST'
  | 'DISQUALIFIED';
export type PointCategory = 'MATCH' | 'LEADERSHIP' | 'WEEKLY' | 'PENALTY';

export interface Team {
  id: string;
  name: string;
  division: Division;
  color_hex: string;
  is_active: boolean;
  created_at: string;
}

export interface Player {
  id: string;
  discord_name: string | null;
  discord_id: string | null;
  avatar_url: string | null;
  riot_id: string | null;
  valorant_rank: string | null;
  team_id: string | null;
  division: Division;
  team_name: string | null;
  role: string | null;
  status: PlayerStatus;
  total_points: number;
  created_at: string;
  teams?: Team | null;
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
  category: PointCategory;
  created_at: string;
  tournaments?: Tournament | null;
}
