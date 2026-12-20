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
