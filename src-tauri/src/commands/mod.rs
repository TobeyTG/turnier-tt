pub mod division;
pub mod general;
pub mod group;
pub mod group_player;
pub mod r#match;
pub mod player;
pub mod player_division;
pub mod print;
pub mod set;
pub mod splashscreen;
pub mod tournament;
pub mod window;

pub fn builder() -> tauri_specta::Builder<tauri::Wry> {
    tauri_specta::Builder::new()
        .events(tauri_specta::collect_events![crate::app_state::Changed])
        .commands(tauri_specta::collect_commands![
            player::create_player,
            player::delete_player_by_id,
            player::get_player_by_id,
            player::get_players,
            player::update_player_by_id,
            player::get_players_by_division_id,
            splashscreen::close_splashscreen,
            division::create_division,
            division::get_division_by_id,
            division::get_divisions,
            division::set_qualifying_places,
            division::set_phase,
            division::delete_division_by_id,
            division::update_division_by_id,
            player_division::create_player_division,
            player_division::get_player_division_by_player_id,
            player_division::get_player_division_by_division_id,
            player_division::delete_all_player_division_by_player_id,
            player_division::add_player_to_division_by_name,
            player_division::update_player_division,
            player_division::set_best_players,
            group::create_groups,
            group::get_groups_by_division_id,
            group::get_group_by_id,
            group::remove_all_players_from_division_groups,
            group::delete_all_groups_by_division_id,
            group_player::create_group_player,
            group_player::get_group_player_by_group_id,
            group_player::get_players_by_group_id,
            group_player::delete_group_player_by_ids,
            group_player::get_group_player_by_division_id,
            r#match::create_match,
            r#match::get_all_matches,
            r#match::get_all_matches_not_done,
            r#match::get_all_matches_done,
            r#match::get_matches_by_division_id,
            r#match::get_matches_by_division_id_not_done,
            r#match::get_matches_by_division_id_done,
            r#match::delete_matches_by_player_id_and_division_id,
            r#match::delete_matches_by_division_id,
            r#match::delete_matches_by_group_id,
            r#match::update_match_by_id,
            r#match::get_matches_by_group_id,
            r#match::get_ko_matches_by_division_id,
            r#match::delete_ko_matches_by_division_id,
            r#match::remove_all_players_from_ko_by_division_id,
            r#match::get_match_by_id,
            r#match::count_all_group_matches_by_division_id_not_done,
            set::create_set,
            set::delete_all_sets_by_match_id,
            general::truncate_all_tables,
            tournament::create_or_update_tournament,
            tournament::get_tournament,
            window::create_window,
            print::get_printers,
            print::print_pdf,
            print::generate_match_sheet,
            print::generate_test_sheet,
        ])
}

pub fn export_bindings() {
    builder()
        .export(
            specta_typescript::Typescript::default(),
            "../src/bindings.ts",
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
