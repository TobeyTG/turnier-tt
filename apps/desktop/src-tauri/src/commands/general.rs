use crate::app_state::AppState;
use crate::error::AppResult;
use crate::sync;
use service::general::GeneralService;
use std::sync::atomic::Ordering;
use tauri::State;

#[tauri::command]
pub async fn truncate_all_tables(state: State<'_, AppState>) -> AppResult<()> {
    state.sync_running.store(false, Ordering::Relaxed);
    let _ = sync::delete_all_data(&state.db).await;
    GeneralService::truncate_all_tables(&state.db).await?;
    state.changed();
    Ok(())
}
