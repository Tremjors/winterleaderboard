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
