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

#[tauri::command]
pub async fn set_qualifying_places(
    state: State<'_, AppState>,
    division_id: i32,
    qualifying_places: i32,
) -> Result<(), String> {
    let db = &state.db;
    let result = DivisionService::set_qualifying_places(db, division_id, qualifying_places).await;
    match result {
        Ok(_) => Ok(()),
        Err(err) => Err(format!("Error setting qualifying places: {}", err)),
    }
}

#[tauri::command]
pub async fn set_phase(
    state: State<'_, AppState>,
    division_id: i32,
    phase: String,
) -> Result<(), String> {
    let db = &state.db;
    let result = DivisionService::set_phase(db, division_id, phase).await;
    match result {
        Ok(_) => Ok(()),
        Err(err) => Err(format!("Error setting qualifying places: {}", err)),
    }
}

#[tauri::command]
pub async fn delete_division_by_id(state: State<'_, AppState>, id: i32) -> Result<(), String> {
    let db = &state.db;
    let result = DivisionService::delete_division_by_id(db, id).await;
    match result {
        Ok(_) => Ok(()),
        Err(err) => Err(format!("Error deleting division: {}", err)),
    }
}

#[tauri::command]
pub async fn update_division_by_id(
    state: State<'_, AppState>,
    id: i32,
    division: division::Model,
) -> Result<(), String> {
    let db = &state.db;
    let result = DivisionService::update_by_id(db, id, division).await;
    match result {
        Ok(_) => Ok(()),
        Err(err) => Err(format!("Error updating division: {}", err)),
    }
}
