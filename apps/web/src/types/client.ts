export interface SyncType {
  tournament: Tournament;
  event: {
    data: Division | Player | PlayerDivision | Tournament | Group | GroupPlayer | Match | MatchSet | TeamGame;
    destination_table: string;
    method: "create" | "update" | "delete" | "INSERT" | "UPDATE" | "DELETE";
  };
}

export interface Division {
  id: number;
  name: string;
  division_type?: string;
  gender?: string;
  birth_year_from?: number;
  birth_year_till?: number;
  date?: string;
  time?: string;
  ttr_from?: number;
  ttr_until?: number;
  win_sets?: number;
  start_money?: number;
  late_registration_fee?: number;
  winning_points?: number;
  ko_rounds?: number;
  play_out_third_place?: boolean;
  play_out_all_ko_places?: boolean;
  ko_troust_round?: boolean;
  qualifying_places?: number;
}

export interface Player {
  id: string;
  first_name: string;
  last_name: string;
  club?: string;
  birth_year: number;
  ttr: number;
  paid?: boolean;
  divisions?: Record<string, boolean>;
  divisionName?: string;
  gender?: "men" | "woman";
  pin?: string | null;
}

export interface Tournament {
  id?: number;
  name: string;
  place: string;
  print_on_shout: boolean;
  printer?: string;
  sync_data: boolean;
  self_scoring?: boolean;
  uuid: string;
}

export interface PlayerDivision {
  player_id: number;
  division_id: number;
  partner_id?: number | null;
}

export interface Group {
  id: number;
  name: string;
  division_id: number;
}

export interface GroupPlayer {
  group_id: string;
  player_id: string;
}

export interface Match {
  id?: number;
  player1?: number;
  player2?: number;
  division_id: number;
  group_id?: number;
  match_date?: string;
  table_name?: string;
  done: boolean;
  winner?: string;
  parent_match_id?: string;
  round?: number;
  match_type: "ko" | "group" | "cup";
  place?: number;
  bracket?: string | null;
  walkover?: boolean;
}

export interface MatchSet {
  id?: number;
  match_id: number;
  set_number: number;
  player1_score: number;
  player2_score: number;
}

export interface TeamGame {
  id: number;
  match_id: number;
  number: number;
  sets: string;
  winner: number;
  home: string;
  away: string;
}
