use crate::app_state::AppState;
use crate::error::AppResult;
use ::entity::set;
use service::SetService;
use tauri::State;

#[tauri::command]
pub async fn create_set(state: State<'_, AppState>, set: set::Model) -> AppResult<set::Model> {
    let result = SetService::create_set(&state.db, set).await?.try_into()?;
    state.changed();
    Ok(result)
}

#[tauri::command]
pub async fn delete_all_sets_by_match_id(
    state: State<'_, AppState>,
    match_id: i32,
) -> AppResult<()> {
    SetService::delete_all_sets_by_match_id(&state.db, match_id).await?;
    state.changed();
    Ok(())
}
