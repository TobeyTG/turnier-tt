use crate::app_state::AppState;
use crate::error::AppResult;
use ::entity::division;
use service::DivisionService;
use tauri::State;

#[tauri::command]
pub async fn create_division(
    state: State<'_, AppState>,
    division: division::Model,
) -> AppResult<()> {
    DivisionService::create_division(&state.db, division).await?;
    state.changed();
    Ok(())
}

#[tauri::command]
pub async fn get_divisions(state: State<'_, AppState>) -> AppResult<Vec<division::Model>> {
    Ok(DivisionService::get_all_divisions(&state.db).await?)
}

#[tauri::command]
pub async fn get_division_by_id(
    state: State<'_, AppState>,
    id: i32,
) -> AppResult<Option<division::Model>> {
    Ok(DivisionService::get_division_by_id(&state.db, id).await?)
}

/// Starts the Endrunde (qualified players) or Trostrunde (the others) of a finished group stage
/// as a class of its own; returns its id.
#[tauri::command]
pub async fn create_follow_up_division(
    state: State<'_, AppState>,
    division_id: i32,
    consolation: bool,
) -> AppResult<i32> {
    let id = DivisionService::create_follow_up(&state.db, division_id, consolation).await?;
    state.changed();
    Ok(id)
}

#[tauri::command]
pub async fn delete_division_by_id(state: State<'_, AppState>, id: i32) -> AppResult<()> {
    DivisionService::delete_division_by_id(&state.db, id).await?;
    state.changed();
    Ok(())
}

#[tauri::command]
pub async fn update_division_by_id(
    state: State<'_, AppState>,
    id: i32,
    division: division::Model,
) -> AppResult<()> {
    DivisionService::update_by_id(&state.db, id, division).await?;
    state.changed();
    Ok(())
}
