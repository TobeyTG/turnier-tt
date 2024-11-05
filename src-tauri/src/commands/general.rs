use crate::app_state::AppState;
use service::general::GeneralService;
use tauri::State;
use std::sync::atomic::Ordering;
use crate::sync;

#[tauri::command]
pub async fn truncate_all_tables(state: State<'_, AppState>) -> Result<String, String> {
    let db = &state.db;
    state.sync_running.store(false, Ordering::Relaxed);
    let _ = sync::delete_all_data(db).await;
    
    GeneralService::truncate_all_tables(db).await
}
