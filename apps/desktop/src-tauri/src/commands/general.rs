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

/// Replaces the whole tournament with the backup at `path`. Does nothing and returns false if the present state cannot be
/// backed up first, unless `without_backup`: a restore is also the way out of a broken database.
#[tauri::command]
pub async fn restore_database(
    state: State<'_, AppState>,
    path: String,
    without_backup: bool,
) -> AppResult<bool> {
    let _change = state.tournament_lock.lock().await;
    let _sync = state.sync_lock.lock().await;
    let backups = crate::backup::before_replacing(&state).await;
    if backups.is_err() && !without_backup {
        return Ok(false);
    }
    let before = service::TournamentService::get_tournament(&state.db).await?;
    // Live shows the restored tournament only: drop what it has and send the backup's history again.
    sync::delete_from_live_after(
        &sync::deletions_file(&state),
        before.as_ref(),
        crate::backup::restore(&state.db, path.as_ref()),
    )
    .await?;
    // Only now: the chosen file may have been the oldest one.
    if let Ok(backups) = &backups {
        crate::backup::prune(backups);
    }
    if let Some(before) = &before {
        // Live knows this tournament by the secret it has now, and whether it runs is not the backup's to decide.
        service::TournamentService::keep_live(&state.db, before).await?;
    }
    service::EventConsumerService::create_or_update_event_consumer(&state.db, None).await?;
    let restored = service::TournamentService::get_tournament(&state.db).await?;
    state
        .sync_running
        .store(restored.is_some_and(|t| t.sync_data), Ordering::Relaxed);
    state.set_live_problem(None);
    state.changed();
    Ok(true)
}

#[tauri::command]
pub async fn truncate_all_tables(state: State<'_, AppState>) -> AppResult<()> {
    let _change = state.tournament_lock.lock().await;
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
/// Last year's results stay there as they are. False if Live did not get the last of them.
#[tauri::command]
pub async fn start_next_tournament(state: State<'_, AppState>) -> AppResult<bool> {
    let _change = state.tournament_lock.lock().await;
    let backups = crate::backup::before_replacing(&state).await?;
    crate::backup::prune(&backups);
    let old = service::TournamentService::get_tournament(&state.db).await?;
    let live = old.as_ref().is_some_and(|old| old.sync_data);
    // First, so that the workers do not begin another request while this waits for the lock.
    state.sync_running.store(false, Ordering::Relaxed);
    let _sync = state.sync_lock.lock().await;
    let complete = match &old {
        Some(old) if live => sync::close_on_live(&state, old).await,
        _ => true,
    };
    if let Err(err) = GeneralService::start_next(&state.db).await {
        state.sync_running.store(live, Ordering::Relaxed);
        return Err(err.into());
    }
    if let Some(old) = &old {
        sync::keep_on_live(&sync::deletions_file(&state), old);
    }
    state.set_live_problem(None);
    state.changed();
    Ok(complete)
}
