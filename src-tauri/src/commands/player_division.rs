use crate::app_state::AppState;
use service::PlayerDivisionService;
use tauri::State;

use ::entity::player_division;

#[tauri::command]
pub async fn create_player_division(
    state: State<'_, AppState>,
    player_id: i32,
    division_id: i32,
) -> Result<(), String> {
    let db = &state.db;
    let result = PlayerDivisionService::create_entry(db, player_id, division_id).await;
    match result {
        Ok(_) => Ok(()),
        Err(err) => Err(format!("Error creating player-division entry: {}", err)),
    }
}

#[tauri::command]
pub async fn get_player_division_by_player_id(
    state: State<'_, AppState>,
    player_id: i32,
) -> Result<Vec<player_division::Model>, String> {
    let db = &state.db;
    let result = PlayerDivisionService::get_entries_by_player_id(db, player_id).await;
    match result {
        Ok(entries) => Ok(entries),
        Err(err) => Err(format!("Error getting player-division entry: {}", err)),
    }
}

#[tauri::command]
pub async fn get_player_division_by_division_id(
    state: State<'_, AppState>,
    division_id: i32,
) -> Result<Vec<player_division::Model>, String> {
    let db = &state.db;
    let result = PlayerDivisionService::get_entries_by_division_id(db, division_id).await;
    match result {
        Ok(entries) => Ok(entries),
        Err(err) => Err(format!("Error getting player-division entry: {}", err)),
    }
}

#[tauri::command]
pub async fn delete_all_player_division_by_player_id(
    state: State<'_, AppState>,
    player_id: i32,
) -> Result<(), String> {
    let db = &state.db;
    let result = PlayerDivisionService::delete_all_entries_by_player_id(db, player_id).await;
    match result {
        Ok(_) => Ok(()),
        Err(err) => Err(format!("Error deleting player-division entries: {}", err)),
    }
}

#[tauri::command]
pub async fn add_player_to_division_by_name(
    state: State<'_, AppState>,
    division_name: String,
    player_id: i32,
) -> Result<(), String> {
    let db = &state.db;
    let result =
        PlayerDivisionService::add_player_to_division_by_name(db, &division_name, player_id).await;
    match result {
        Ok(_) => Ok(()),
        Err(err) => Err(format!("Error adding player to division: {}", err)),
    }
}
