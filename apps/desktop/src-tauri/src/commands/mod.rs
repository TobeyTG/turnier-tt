pub mod cup;
pub mod division;
pub mod general;
pub mod group;
pub mod hall;
pub mod ko;
pub mod r#match;
pub mod player;
pub mod player_division;
pub mod print;
pub mod speech;
pub mod splashscreen;
pub mod team;
pub mod tournament;
pub mod update;
pub mod window;

pub fn builder() -> tauri_specta::Builder<tauri::Wry> {
    tauri_specta::Builder::new()
        .events(tauri_specta::collect_events![
            crate::app_state::Changed,
            crate::network::HostStopped,
            speech::VoiceProgress,
            update::UpdateProgress
        ])
        .commands(tauri_specta::collect_commands![
            player::delete_player_by_id,
            player::get_players,
            player::save_player,
            player::import_players,
            player::import_roster,
            player::set_late,
            player::roster_size,
            player::search_roster,
            player::import_clicktt,
            player::export_clicktt,
            player::leave_division,
            team::get_teams,
            team::save_team,
            team::get_team_match,
            team::set_team_lineup,
            team::enter_team_game,
            team::clear_team_game,
            team::get_team_balances,
            player::get_candidates,
            player::enroll_players,
            player::assign_start_numbers,
            player::clear_start_numbers,
            player::set_paid,
            player::get_players_by_division_id,
            splashscreen::close_splashscreen,
            division::create_division,
            division::get_division_by_id,
            division::get_divisions,
            division::delete_division_by_id,
            division::create_follow_up_division,
            division::update_division_by_id,
            player_division::get_player_division_by_player_id,
            player_division::get_player_division_by_division_id,
            player_division::update_player_division,
            player_division::set_best_players,
            player_division::get_participants,
            player_division::pair_players,
            player_division::unpair_players,
            group::get_groups_by_division_id,
            group::get_group_by_id,
            group::get_group_standings,
            group::setup_groups,
            group::draw_groups,
            group::add_player_to_group,
            group::remove_player_from_group,
            group::clear_groups,
            group::delete_groups,
            group::get_players_without_group,
            cup::get_cup_state,
            cup::draw_cup_round,
            cup::delete_cup_round,
            ko::get_ko_entrants,
            ko::draw_ko,
            ko::delete_ko,
            ko::get_ko_editing,
            ko::place_ko_player,
            hall::get_hall_tables,
            hall::set_table_locked,
            hall::arrange_tables,
            hall::move_table,
            r#match::get_all_matches_not_done,
            r#match::get_all_matches_done,
            r#match::get_matches_by_division_id_not_done,
            r#match::get_matches_by_division_id_done,
            r#match::assign_table,
            r#match::plan_matches,
            r#match::get_plan_rows,
            r#match::add_plan_row,
            r#match::clear_plan,
            r#match::get_match,
            r#match::get_ko_matches_by_division_id,
            r#match::preview_result,
            r#match::enter_result,
            r#match::enter_walkover,
            r#match::withdraw_player,
            r#match::mark_sheets_printed,
            r#match::set_direct_ko,
            general::truncate_all_tables,
            general::backup_database,
            general::restore_database,
            general::auto_backup_dir,
            general::start_next_tournament,
            tournament::change_tournament,
            tournament::get_tournament,
            tournament::report_url,
            tournament::get_live_problem,
            tournament::test_connection,
            window::create_window,
            window::get_monitors,
            window::identify_monitors,
            window::get_open_displays,
            window::open_display,
            window::close_display,
            print::get_printers,
            print::print_match_sheet,
            print::print_test_sheet,
            print::get_score_sheets,
            print::get_sheet_templates,
            speech::get_downloaded_voice,
            speech::install_voice,
            speech::cancel_voice,
            speech::remove_voice,
            speech::speak,
            update::check_update,
            update::get_update_download,
            update::download_update,
            update::cancel_update,
            update::install_update,
            crate::network::get_network,
            crate::network::set_hosting,
            crate::network::find_hosts,
            crate::network::connect_host,
            crate::network::disconnect_host,
            crate::network::forget_last_host,
        ])
}

pub fn export_bindings() {
    builder()
        .export(
            specta_typescript::Typescript::default(),
            concat!(env!("CARGO_MANIFEST_DIR"), "/../src/bindings.ts"),
        )
        .expect("Failed to export typescript bindings");
}

#[cfg(test)]
mod tests {
    #[test]
    fn export_bindings() {
        super::export_bindings();
    }
}
