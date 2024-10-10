use crate::app_state::AppState;
use ::entity::group_player;
use ::entity::player;
use service::GroupPlayerService;
use tauri::State;

#[tauri::command]
pub async fn create_group_player(
    state: State<'_, AppState>,
    group_id: i32,
    player_id: i32,
) -> Result<(), String> {
    let db = &state.db;
    let result = GroupPlayerService::create_entry(db, group_id, player_id).await;
    match result {
        Ok(_) => Ok(()),
        Err(err) => Err(format!("Error creating group-player entry: {}", err)),
    }
}

#[tauri::command]
pub async fn get_group_player_by_group_id(
    state: State<'_, AppState>,
    group_id: i32,
) -> Result<Vec<group_player::Model>, String> {
    let db = &state.db;
    let result = GroupPlayerService::get_entries_by_group_id(db, group_id).await;
    match result {
        Ok(entries) => Ok(entries),
        Err(err) => Err(format!("Error getting group-player entries: {}", err)),
    }
}

#[tauri::command]
pub async fn get_players_by_group_id(
    state: State<'_, AppState>,
    group_id: i32,
) -> Result<Vec<player::Model>, String> {
    let db = &state.db;
    let result = GroupPlayerService::get_players_by_group_id(db, group_id).await;
    match result {
        Ok(players) => Ok(players),
        Err(err) => Err(format!("Error getting players by group ID: {}", err)),
    }
}

#[tauri::command]
pub async fn delete_group_player_by_ids(
    state: State<'_, AppState>,
    group_id: i32,
    player_id: i32,
) -> Result<(), String> {
    let db = &state.db;
    let result =
        GroupPlayerService::delete_entry_by_player_and_group(db, group_id, player_id).await;
    match result {
        Ok(_) => Ok(()),
        Err(err) => Err(format!("Error deleting group-player entry: {}", err)),
    }
}

#[tauri::command]
pub async fn get_group_player_by_division_id(
    state: State<'_, AppState>,
    division_id: i32,
) -> Result<Vec<group_player::Model>, String> {
    let db = &state.db;
    let result = GroupPlayerService::get_entries_by_division_id(db, division_id).await;
    match result {
        Ok(entries) => Ok(entries),
        Err(err) => Err(format!(
            "Error getting group-player entries by division ID: {}",
            err
        )),
    }
}
