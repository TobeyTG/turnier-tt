use crate::app_state::AppState;
use crate::error::AppResult;
use ::entity::player;
use service::{PlayerDivisionService, PlayerService};
use tauri::State;

#[tauri::command]
pub async fn create_player(
    state: State<'_, AppState>,
    player: player::Model,
) -> AppResult<player::Model> {
    let result = PlayerService::create_player(&state.db, player)
        .await?
        .try_into()?;
    state.changed();
    Ok(result)
}

#[tauri::command]
pub async fn get_players(state: State<'_, AppState>) -> AppResult<Vec<player::Model>> {
    Ok(PlayerService::get_all_players(&state.db).await?)
}

#[tauri::command]
pub async fn get_player_by_id(
    state: State<'_, AppState>,
    id: i32,
) -> AppResult<Option<player::Model>> {
    Ok(PlayerService::get_player_by_id(&state.db, id).await?)
}

#[tauri::command]
pub async fn delete_player_by_id(state: State<'_, AppState>, id: i32) -> AppResult<()> {
    PlayerService::delete_player_by_id(&state.db, id).await?;
    state.changed();
    Ok(())
}

#[tauri::command]
pub async fn update_player_by_id(
    state: State<'_, AppState>,
    id: i32,
    player: player::Model,
) -> AppResult<player::Model> {
    let result = PlayerService::update_by_id(&state.db, id, player)
        .await?
        .try_into()?;
    state.changed();
    Ok(result)
}

#[tauri::command]
pub async fn get_players_by_division_id(
    state: State<'_, AppState>,
    division_id: i32,
) -> AppResult<Vec<player::Model>> {
    Ok(PlayerDivisionService::get_players_by_division_id(&state.db, division_id).await?)
}
