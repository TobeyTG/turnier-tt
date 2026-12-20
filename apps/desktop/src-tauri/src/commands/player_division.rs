use crate::app_state::AppState;
use crate::error::AppResult;
use ::entity::player_division;
use service::{Participant, PlayerDivisionService};
use tauri::State;

#[tauri::command]
pub async fn get_player_division_by_player_id(
    state: State<'_, AppState>,
    player_id: i32,
) -> AppResult<Vec<player_division::Model>> {
    Ok(PlayerDivisionService::get_entries_by_player_id(&state.db, player_id).await?)
}

#[tauri::command]
pub async fn get_player_division_by_division_id(
    state: State<'_, AppState>,
    division_id: i32,
) -> AppResult<Vec<player_division::Model>> {
    Ok(PlayerDivisionService::get_entries_by_division_id(&state.db, division_id).await?)
}

#[tauri::command]
pub async fn update_player_division(
    state: State<'_, AppState>,
    player_id: i32,
    division_id: i32,
    is_present: bool,
    set_position: Option<i32>,
) -> AppResult<()> {
    PlayerDivisionService::update_entry(
        &state.db,
        player_id,
        division_id,
        is_present,
        set_position,
    )
    .await?;
    state.changed();
    Ok(())
}

#[tauri::command]
pub async fn set_best_players(
    state: State<'_, AppState>,
    division_id: i32,
    count: i32,
) -> AppResult<()> {
    PlayerDivisionService::set_best_players(&state.db, division_id, count).await?;
    state.changed();
    Ok(())
}

#[tauri::command]
pub async fn get_participants(
    state: State<'_, AppState>,
    division_id: i32,
) -> AppResult<Vec<Participant>> {
    Ok(PlayerDivisionService::participants(state.db.as_ref(), division_id).await?)
}

#[tauri::command]
pub async fn pair_players(
    state: State<'_, AppState>,
    division_id: i32,
    player_id: i32,
    partner_id: i32,
) -> AppResult<()> {
    PlayerDivisionService::pair(&state.db, division_id, player_id, partner_id).await?;
    state.changed();
    Ok(())
}

#[tauri::command]
pub async fn unpair_players(
    state: State<'_, AppState>,
    division_id: i32,
    player_id: i32,
) -> AppResult<()> {
    PlayerDivisionService::unpair(&state.db, division_id, player_id).await?;
    state.changed();
    Ok(())
}
