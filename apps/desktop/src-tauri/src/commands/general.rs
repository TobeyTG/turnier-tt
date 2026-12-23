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

/// Where the automatic backups go.
#[tauri::command]
pub fn auto_backup_dir(state: State<'_, AppState>) -> String {
    crate::data_dir(&state.app)
        .join("backups")
        .to_string_lossy()
        .into_owned()
}

/// Replaces the whole tournament with the backup at `path`.
#[tauri::command]
pub async fn restore_database(state: State<'_, AppState>, path: String) -> AppResult<()> {
    let _sync = state.sync_lock.lock().await;
    let before = service::TournamentService::get_tournament(&state.db).await?;
    crate::backup::restore(&state.db, path.as_ref()).await?;
    // Live shows the restored tournament only: drop what it has and send the backup's history again.
    if let Some(before) = &before {
        // Live knows this tournament by the secret it has now, not by the backup's.
        service::TournamentService::keep_live_secret(&state.db, before).await?;
    }
    let _ = sync::delete_from_live(before).await;
    service::EventConsumerService::create_or_update_event_consumer(&state.db, None).await?;
    let restored = service::TournamentService::get_tournament(&state.db).await?;
    state
        .sync_running
        .store(restored.is_some_and(|t| t.sync_data), Ordering::Relaxed);
    state.changed();
    Ok(())
}

#[tauri::command]
pub async fn truncate_all_tables(state: State<'_, AppState>) -> AppResult<()> {
    state.sync_running.store(false, Ordering::Relaxed);
    let _sync = state.sync_lock.lock().await;
    let _ = sync::delete_all_data(&state.db).await;
    GeneralService::truncate_all_tables(&state.db).await?;
    state.changed();
    Ok(())
}

/// Next year's edition: classes and settings stay. Last year's results stay on Live as they are.
#[tauri::command]
pub async fn start_next_tournament(state: State<'_, AppState>) -> AppResult<()> {
    let _sync = state.sync_lock.lock().await;
    GeneralService::start_next(&state.db).await?;
    state.changed();
    Ok(())
}
