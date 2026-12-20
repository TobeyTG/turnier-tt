use crate::app_state::AppState;
use crate::error::AppResult;
use service::{CupService, CupState};
use tauri::State;

#[tauri::command]
pub async fn get_cup_state(state: State<'_, AppState>, division_id: i32) -> AppResult<CupState> {
    Ok(CupService::state(&state.db, division_id).await?)
}

#[tauri::command]
pub async fn draw_cup_round(state: State<'_, AppState>, division_id: i32) -> AppResult<()> {
    CupService::next_round(&state.db, division_id).await?;
    state.changed();
    Ok(())
}

#[tauri::command]
pub async fn delete_cup_round(state: State<'_, AppState>, division_id: i32) -> AppResult<()> {
    CupService::delete_last_round(&state.db, division_id).await?;
    state.changed();
    Ok(())
}
