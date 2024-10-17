use crate::app_state::AppState;
use ::entity::set;
use service::SetService;
use tauri::State;

#[tauri::command]
pub async fn create_set(state: State<'_, AppState>, set: set::Model) -> Result<set::Model, String> {
    let db = &state.db;
    let result = SetService::create_set(db, set).await;
    match result {
        Ok(active_model) => match active_model.try_into() {
            Ok(created_set) => Ok(created_set),
            Err(e) => Err(format!("Error converting ActiveModel to Model: {}", e)),
        },
        Err(err) => Err(format!("Error creating set: {}", err)),
    }
}

#[tauri::command]
pub async fn delete_all_sets_by_match_id(
    state: State<'_, AppState>,
    match_id: i32,
) -> Result<(), String> {
    let db = &state.db;
    let result = SetService::delete_all_sets_by_match_id(db, match_id).await;
    match result {
        Ok(_) => Ok(()),
        Err(err) => Err(format!("Error deleting sets: {}", err)),
    }
}
