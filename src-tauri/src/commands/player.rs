use crate::app_state::AppState;
use service::PlayerDivisionService;
use service::PlayerService;
use tauri::State;

use ::entity::player;

#[tauri::command]
pub async fn create_player(
    state: State<'_, AppState>,
    player: player::Model,
) -> Result<player::Model, String> {
    let db = &state.db;
    let result = PlayerService::create_player(db, player).await;
    match result {
        Ok(active_model) => match active_model.try_into() {
            Ok(created_player) => Ok(created_player),
            Err(e) => Err(format!("Error converting ActiveModel to Model: {}", e)),
        },
        Err(err) => Err(format!("Error creating player: {}", err)),
    }
}

#[tauri::command]
pub async fn get_players(state: State<'_, AppState>) -> Result<Vec<player::Model>, String> {
    let db = &state.db;
    let result = PlayerService::get_all_players(db).await;
    match result {
        Ok(players) => Ok(players),
        Err(err) => Err(format!("Error getting players: {}", err)),
    }
}

#[tauri::command]
pub async fn get_player_by_id(
    state: State<'_, AppState>,
    id: i32,
) -> Result<Option<player::Model>, String> {
    let db = &state.db;
    let result = PlayerService::get_player_by_id(db, id).await;
    match result {
        Ok(player) => Ok(player),
        Err(err) => Err(format!("Error getting player: {}", err)),
    }
}

#[tauri::command]
pub async fn delete_player_by_id(state: State<'_, AppState>, id: i32) -> Result<(), String> {
    let db = &state.db;
    let result = PlayerService::delete_player_by_id(db, id).await;
    match result {
        Ok(_) => Ok(()),
        Err(err) => Err(format!("Error deleting player: {}", err)),
    }
}

#[tauri::command]
pub async fn update_player_by_id(
    state: State<'_, AppState>,
    id: i32,
    player: player::Model,
) -> Result<player::Model, String> {
    let db = &state.db;
    let result = PlayerService::update_by_id(db, id, player).await;
    match result {
        Ok(active_model) => match active_model.try_into() {
            Ok(updated_player) => Ok(updated_player),
            Err(e) => Err(format!("Error converting ActiveModel to Model: {}", e)),
        },
        Err(err) => Err(format!("Error updating player: {}", err)),
    }
}

#[tauri::command]
pub async fn get_players_by_division_id(
    state: State<'_, AppState>,
    division_id: i32,
) -> Result<Vec<player::Model>, String> {
    let db = &state.db;
    let result = PlayerDivisionService::get_players_by_division_id(db, division_id).await;
    match result {
        Ok(players) => Ok(players),
        Err(err) => Err(format!("Error getting players: {}", err)),
    }
}
