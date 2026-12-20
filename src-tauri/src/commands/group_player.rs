use crate::app_state::AppState;
use crate::error::AppResult;
use ::entity::{group_player, player};
use service::GroupPlayerService;
use tauri::State;

#[tauri::command]
pub async fn create_group_player(
    state: State<'_, AppState>,
    group_id: i32,
    player_id: i32,
) -> AppResult<()> {
    GroupPlayerService::create_entry(&state.db, group_id, player_id).await?;
    state.changed();
    Ok(())
}

#[tauri::command]
pub async fn get_group_player_by_group_id(
    state: State<'_, AppState>,
    group_id: i32,
) -> AppResult<Vec<group_player::Model>> {
    Ok(GroupPlayerService::get_entries_by_group_id(&state.db, group_id).await?)
}

#[tauri::command]
pub async fn get_players_by_group_id(
    state: State<'_, AppState>,
    group_id: i32,
) -> AppResult<Vec<player::Model>> {
    Ok(GroupPlayerService::get_players_by_group_id(&state.db, group_id).await?)
}

#[tauri::command]
pub async fn delete_group_player_by_ids(
    state: State<'_, AppState>,
    group_id: i32,
    player_id: i32,
) -> AppResult<()> {
    GroupPlayerService::delete_entry_by_player_and_group(&state.db, group_id, player_id).await?;
    state.changed();
    Ok(())
}

#[tauri::command]
pub async fn get_group_player_by_division_id(
    state: State<'_, AppState>,
    division_id: i32,
) -> AppResult<Vec<group_player::Model>> {
    Ok(GroupPlayerService::get_entries_by_division_id(&state.db, division_id).await?)
}
