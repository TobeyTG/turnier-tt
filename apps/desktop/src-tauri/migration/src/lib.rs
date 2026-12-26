#![allow(clippy::enum_variant_names)]

pub use sea_orm_migration::prelude::*;

mod m20240818_183529_create_division;
mod m20240825_222711_create_player_table;
mod m20240828_134459_create_player_division_table;
mod m20240913_144432_create_group_table;
mod m20240913_145426_create_group_player_table;
mod m20241002_144258_create_match_table;
mod m20241012_204535_create_set_table;
mod m20241015_220701_create_tournament_table;
mod m20241024_122612_create_event_table;
mod m20241026_233444_create_event_consumer_table;
mod m20261220_000001_add_sync_token;
mod m20261220_000002_add_doubles_partner;
mod m20261220_000003_add_walkover;
mod m20261220_000004_add_third_place;
mod m20261220_000005_add_withdrawn;
mod m20261220_000006_add_start_number;
mod m20261220_000007_add_finished_at;
mod m20261220_000008_add_cup_system;
mod m20261220_000009_add_sheet_printed;
mod m20261220_000010_add_direct_ko;
mod m20261220_000011_add_certificates_printed;
mod m20261220_000012_add_placement_matches;
mod m20261220_000013_add_paid;
mod m20261221_000014_add_system;
mod m20261221_000015_add_match_minutes;
mod m20261221_000016_add_match_plan;
mod m20261221_000017_add_player_pin;
mod m20261221_000018_add_clicktt_file;
mod m20261221_000019_add_player_clicktt;
mod m20261222_000020_add_carry_over;
mod m20261222_000021_add_teams;
mod m20261222_000022_add_team_game_players;
mod m20261222_000023_add_roster;
mod m20261222_000024_add_payment;
mod m20261222_000025_add_live_url;
mod m20261223_000026_add_live_secret;
mod m20261226_000027_add_sheet_table;
mod m20261226_000028_add_hall_table;
mod m20261226_000029_add_plan_row;
mod m20261226_000030_add_pronunciation;

pub struct Migrator;

#[async_trait::async_trait]
impl MigratorTrait for Migrator {
    fn migrations() -> Vec<Box<dyn MigrationTrait>> {
        vec![
            Box::new(m20240818_183529_create_division::Migration),
            Box::new(m20240825_222711_create_player_table::Migration),
            Box::new(m20240828_134459_create_player_division_table::Migration),
            Box::new(m20240913_144432_create_group_table::Migration),
            Box::new(m20240913_145426_create_group_player_table::Migration),
            Box::new(m20241002_144258_create_match_table::Migration),
            Box::new(m20241012_204535_create_set_table::Migration),
            Box::new(m20241015_220701_create_tournament_table::Migration),
            Box::new(m20241024_122612_create_event_table::Migration),
            Box::new(m20241026_233444_create_event_consumer_table::Migration),
            Box::new(m20261220_000001_add_sync_token::Migration),
            Box::new(m20261220_000002_add_doubles_partner::Migration),
            Box::new(m20261220_000003_add_walkover::Migration),
            Box::new(m20261220_000004_add_third_place::Migration),
            Box::new(m20261220_000005_add_withdrawn::Migration),
            Box::new(m20261220_000006_add_start_number::Migration),
            Box::new(m20261220_000007_add_finished_at::Migration),
            Box::new(m20261220_000008_add_cup_system::Migration),
            Box::new(m20261220_000009_add_sheet_printed::Migration),
            Box::new(m20261220_000010_add_direct_ko::Migration),
            Box::new(m20261220_000011_add_certificates_printed::Migration),
            Box::new(m20261220_000012_add_placement_matches::Migration),
            Box::new(m20261220_000013_add_paid::Migration),
            Box::new(m20261221_000014_add_system::Migration),
            Box::new(m20261221_000015_add_match_minutes::Migration),
            Box::new(m20261221_000016_add_match_plan::Migration),
            Box::new(m20261221_000017_add_player_pin::Migration),
            Box::new(m20261221_000018_add_clicktt_file::Migration),
            Box::new(m20261221_000019_add_player_clicktt::Migration),
            Box::new(m20261222_000020_add_carry_over::Migration),
            Box::new(m20261222_000021_add_teams::Migration),
            Box::new(m20261222_000022_add_team_game_players::Migration),
            Box::new(m20261222_000023_add_roster::Migration),
            Box::new(m20261222_000024_add_payment::Migration),
            Box::new(m20261222_000025_add_live_url::Migration),
            Box::new(m20261223_000026_add_live_secret::Migration),
            Box::new(m20261226_000027_add_sheet_table::Migration),
            Box::new(m20261226_000028_add_hall_table::Migration),
            Box::new(m20261226_000029_add_plan_row::Migration),
            Box::new(m20261226_000030_add_pronunciation::Migration),
        ]
    }
}
