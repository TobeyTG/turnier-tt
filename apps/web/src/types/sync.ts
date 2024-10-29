export interface SyncType {
  tournament: Tournament;
  event: {
    data: Division | Player;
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
  id: number;
  first_name: string;
  last_name: string;
  club?: string;
  birth_year: number;
  ttr: number;
  paid?: boolean;
  divisions?: Record<string, boolean>;
  divisionName?: string;
  gender?: "men" | "woman";
}

export interface Tournament {
  id?: number;
  name: string;
  place: string;
  print_on_shout: boolean;
  printer?: string;
  sync_data: boolean;
  uuid: string;
}
