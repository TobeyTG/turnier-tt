use crate::app_state::AppState;
use crate::error::AppResult;
use ::entity::player_division;
use service::PlayerDivisionService;
use tauri::State;

#[tauri::command]
pub async fn create_player_division(
    state: State<'_, AppState>,
    player_id: i32,
    division_id: i32,
) -> AppResult<()> {
    PlayerDivisionService::create_entry(&state.db, player_id, division_id).await?;
    state.changed();
    Ok(())
}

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
pub async fn delete_all_player_division_by_player_id(
    state: State<'_, AppState>,
    player_id: i32,
) -> AppResult<()> {
    PlayerDivisionService::delete_all_entries_by_player_id(&state.db, player_id).await?;
    state.changed();
    Ok(())
}

#[tauri::command]
pub async fn add_player_to_division_by_name(
    state: State<'_, AppState>,
    division_name: String,
    player_id: i32,
) -> AppResult<()> {
    PlayerDivisionService::add_player_to_division_by_name(&state.db, &division_name, player_id)
        .await?;
    state.changed();
    Ok(())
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
