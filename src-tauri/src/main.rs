// Prevents additional console window on Windows in release, DO NOT REMOVE!!
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod app_state;
mod commands;
mod print;
mod sync;
mod triggers;

use app_state::AppState;
use entity::tournament;
use migration::{Migrator, MigratorTrait};
use sea_orm::{Database, DatabaseConnection};
use service::TournamentService;
use std::fs::OpenOptions;
use std::sync::atomic::AtomicBool;
use std::sync::Arc;
use tauri::{App, Manager as _};
use triggers::create_triggers;
use uuid::Uuid;

#[tokio::main]
async fn main() {
    let app = tauri::Builder::default()
        .plugin(tauri_plugin_shell::init())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_fs::init())
        .invoke_handler(tauri::generate_handler![
            commands::player::create_player,
            commands::player::delete_player_by_id,
            commands::player::get_player_by_id,
            commands::player::get_players,
            commands::player::update_player_by_id,
            commands::player::get_players_by_division_id,
            commands::splashscreen::close_splashscreen,
            commands::division::create_division,
            commands::division::get_division_by_id,
            commands::division::get_divisions,
            commands::division::set_qualifying_places,
            commands::division::set_phase,
            commands::division::delete_division_by_id,
            commands::division::update_division_by_id,
            commands::player_division::create_player_division,
            commands::player_division::get_player_division_by_player_id,
            commands::player_division::get_player_division_by_division_id,
            commands::player_division::delete_all_player_division_by_player_id,
            commands::player_division::add_player_to_division_by_name,
            commands::player_division::update_player_division,
            commands::player_division::set_best_players,
            commands::group::create_groups,
            commands::group::get_groups_by_division_id,
            commands::group::get_group_by_id,
            commands::group::remove_all_players_from_division_groups,
            commands::group::delete_all_groups_by_division_id,
            commands::group_player::create_group_player,
            commands::group_player::get_group_player_by_group_id,
            commands::group_player::get_players_by_group_id,
            commands::group_player::delete_group_player_by_ids,
            commands::group_player::get_group_player_by_division_id,
            commands::r#match::create_match,
            commands::r#match::get_all_matches,
            commands::r#match::get_all_matches_not_done,
            commands::r#match::get_all_matches_done,
            commands::r#match::get_matches_by_division_id,
            commands::r#match::get_matches_by_division_id_not_done,
            commands::r#match::get_matches_by_division_id_done,
            commands::r#match::delete_matches_by_player_id_and_division_id,
            commands::r#match::delete_matches_by_division_id,
            commands::r#match::delete_matches_by_group_id,
            commands::r#match::update_match_by_id,
            commands::r#match::get_matches_by_group_id,
            commands::r#match::get_ko_matches_by_division_id,
            commands::r#match::delete_ko_matches_by_division_id,
            commands::r#match::remove_all_players_from_ko_by_division_id,
            commands::r#match::get_match_by_id,
            commands::r#match::count_all_group_matches_by_division_id_not_done,
            commands::set::create_set,
            commands::set::delete_all_sets_by_match_id,
            commands::general::truncate_all_tables,
            commands::tournament::create_or_update_tournament,
            commands::tournament::get_tournament,
            commands::window::create_window,
            commands::print::get_printers,
            commands::print::print_pdf,
            commands::print::generate_match_sheet,
            commands::print::generate_test_sheet,
        ])
        .build(tauri::generate_context!())
        .expect("Error building the app");
    if cfg!(windows) {
        print::init_printing_on_windows();
    }
    dotenvy::dotenv().ok();
    let (db, sync_running) = setup_db(&app).await;
    let app_state = AppState {
        db: Arc::new(db),
        sync_running: Arc::new(AtomicBool::new(sync_running)),
    };

    if sync_running {
        sync::start_sync_thread(Arc::new(&app_state.clone())).await;
    }

    app.manage(app_state);

    app.run(|_, _| {});
}

async fn setup_db(app: &App) -> (DatabaseConnection, bool) {
    let mut path = app
        .path()
        .app_data_dir()
        .expect("Could not get app_data_dir");

    if let Err(err) = std::fs::create_dir_all(&path) {
        panic!("Error creating directory: {}", err);
    }

    path.push("db.sqlite");

    if let Err(err) = OpenOptions::new().create_new(true).write(true).open(&path) {
        if err.kind() != std::io::ErrorKind::AlreadyExists {
            panic!("Error creating database file: {}", err);
        }
    } else {
        println!("Database file created at: {:?}", path);
    }

    let db_url = format!("sqlite:{}", path.to_str().unwrap());
    let db = Database::connect(&db_url)
        .await
        .expect("Database connection failed");

    Migrator::up(&db, None)
        .await
        .expect("Failed to run migrations");

    let _ = create_triggers(&db).await;
    //if not tournament exists, create one
    let tournament = TournamentService::get_tournament(&db).await.unwrap();
    if tournament.is_none() {
        TournamentService::create_or_update_tournament(
            &db,
            tournament::Model {
                id: 1,
                uuid: Some(Uuid::new_v4()),
                name: "".to_string(),
                sync_data: false,
                place: "".to_string(),
                print_on_shout: false,
                printer: "".to_string(),
            },
        )
        .await
        .expect("Failed to create default tournament");
    }

    let sync_running = match TournamentService::get_tournament(&db).await {
        Ok(Some(tournament)) => tournament.sync_data,
        _ => false,
    };

    (db, sync_running)
}
