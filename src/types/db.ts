export interface Player {
  id: number;
  first_name: string;
  last_name: string;
  club?: string;
  birth_year: number;
  ttr: number;
  divisions?: Record<string, boolean>;
  divisionName?: string;
  gender?: "men" | "woman";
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
  phase?: string;
}

export interface Group {
  id: number;
  name: string;
  division_id: number;
}

export interface GroupPlayer {
  group_id: number;
  player_id: number;
}

export interface PlayerDivision {
  player_id: number;
  division_id: number;
  is_present?: boolean;
  set_position?: number;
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
  winner?: number;
  parent_match_id?: number;
  round?: number;
  match_type: "ko" | "group";
}

export interface MatchSet {
  id?: number;
  match_id: number;
  set_number: number;
  player1_score: number;
  player2_score: number;
}

export interface Club {
  id: number;
  name: string;
}

export interface Tournament {
  id?: number;
  name: string;
  place: string;
  print_on_shout: boolean;
  printer?: string;
  sync_data: boolean;  
  uuid?: string;
  table_number: number;
}
