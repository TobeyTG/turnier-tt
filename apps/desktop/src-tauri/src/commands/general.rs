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
    crate::backup::auto_dir(&state.app)
        .to_string_lossy()
        .into_owned()
}

/// Replaces the whole tournament with the backup at `path`.
#[tauri::command]
pub async fn restore_database(state: State<'_, AppState>, path: String) -> AppResult<()> {
    let _sync = state.sync_lock.lock().await;
    // May fail: a restore is also the way out of a broken database.
    let backups = crate::backup::before_replacing(&state).await;
    let before = service::TournamentService::get_tournament(&state.db).await?;
    // Live shows the restored tournament only: drop what it has and send the backup's history again.
    sync::delete_from_live_after(
        &sync::deletions_file(&state),
        before.as_ref(),
        crate::backup::restore(&state.db, path.as_ref()),
    )
    .await?;
    // Only now: the chosen file may have been the oldest one.
    if let Ok(backups) = backups {
        crate::backup::prune(&backups);
    }
    if let Some(before) = &before {
        // Live knows this tournament by the secret it has now, not by the backup's.
        service::TournamentService::keep_live_secret(&state.db, before).await?;
    }
    service::EventConsumerService::create_or_update_event_consumer(&state.db, None).await?;
    let restored = service::TournamentService::get_tournament(&state.db).await?;
    state
        .sync_running
        .store(restored.is_some_and(|t| t.sync_data), Ordering::Relaxed);
    state.set_live_problem(None);
    state.changed();
    Ok(())
}

#[tauri::command]
pub async fn truncate_all_tables(state: State<'_, AppState>) -> AppResult<()> {
    let _sync = state.sync_lock.lock().await;
    let backups = crate::backup::before_replacing(&state).await?;
    crate::backup::prune(&backups);
    let old = service::TournamentService::get_tournament(&state.db).await?;
    sync::delete_from_live_after(
        &sync::deletions_file(&state),
        old.as_ref(),
        GeneralService::truncate_all_tables(&state.db),
    )
    .await?;
    state.sync_running.store(false, Ordering::Relaxed);
    state.set_live_problem(None);
    state.changed();
    Ok(())
}

/// Next year's edition: classes and settings stay, but nothing goes to Live before the user starts that again.
/// Last year's results stay there as they are.
#[tauri::command]
pub async fn start_next_tournament(state: State<'_, AppState>) -> AppResult<()> {
    let _sync = state.sync_lock.lock().await;
    let backups = crate::backup::before_replacing(&state).await?;
    crate::backup::prune(&backups);
    let old = service::TournamentService::get_tournament(&state.db).await?;
    GeneralService::start_next(&state.db).await?;
    if let Some(old) = &old {
        sync::keep_on_live(&sync::deletions_file(&state), old);
    }
    state.sync_running.store(false, Ordering::Relaxed);
    state.set_live_problem(None);
    state.changed();
    Ok(())
}
