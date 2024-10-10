use crate::app_state::AppState;
use service::DivisionService;
use tauri::State;

use ::entity::division;

#[tauri::command]
pub async fn create_division(
    state: State<'_, AppState>,
    division: division::Model,
) -> Result<(), String> {
    let db = &state.db;
    let result = DivisionService::create_division(db, division).await;
    match result {
        Ok(_) => Ok(()),
        Err(err) => Err(format!("Error creating division: {}", err)),
    }
}

#[tauri::command]
pub async fn get_divisions(state: State<'_, AppState>) -> Result<Vec<division::Model>, String> {
    let db = &state.db;
    let result = DivisionService::get_all_divisions(db).await;
    match result {
        Ok(divisions) => Ok(divisions),
        Err(err) => Err(format!("Error getting divisions: {}", err)),
    }
}

#[tauri::command]
pub async fn get_division_by_id(
    state: State<'_, AppState>,
    id: i32,
) -> Result<Option<division::Model>, String> {
    let db = &state.db;
    let result = DivisionService::get_division_by_id(db, id).await;
    match result {
        Ok(divisions) => Ok(divisions),
        Err(err) => Err(format!("Error getting division: {}", err)),
    }
}
