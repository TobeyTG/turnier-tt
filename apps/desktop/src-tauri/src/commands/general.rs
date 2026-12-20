use crate::app_state::AppState;
use crate::error::AppResult;
use crate::sync;
use service::general::GeneralService;
use std::sync::atomic::Ordering;
use tauri::State;

#[tauri::command]
pub async fn backup_database(state: State<'_, AppState>, path: String) -> AppResult<()> {
    Ok(crate::backup::backup(&state.db, path.as_ref()).await?)
}

/// Replaces the whole tournament with the backup at `path`.
#[tauri::command]
pub async fn restore_database(state: State<'_, AppState>, path: String) -> AppResult<()> {
    crate::backup::restore(&state.db, path.as_ref()).await?;
    state.changed();
    Ok(())
}

#[tauri::command]
pub async fn truncate_all_tables(state: State<'_, AppState>) -> AppResult<()> {
    state.sync_running.store(false, Ordering::Relaxed);
    let _ = sync::delete_all_data(&state.db).await;
    GeneralService::truncate_all_tables(&state.db).await?;
    state.changed();
    Ok(())
}
