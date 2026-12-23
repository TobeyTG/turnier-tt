use crate::app_state::AppState;
use crate::error::{AppError, AppResult};
use ::entity::tournament;
use service::TournamentService;
use std::sync::atomic::Ordering;
use tauri::State;

#[tauri::command]
pub async fn create_or_update_tournament(
    state: State<'_, AppState>,
    tournament: tournament::Model,
) -> AppResult<tournament::Model> {
    let before = TournamentService::get_tournament(&state.db).await?;
    let new_server =
        crate::sync::live_base(before.as_ref()) != crate::sync::live_base(Some(&tournament));
    let _sync = match new_server {
        true => Some(state.sync_lock.lock().await),
        false => None,
    };
    let saved: tournament::Model =
        TournamentService::create_or_update_tournament(&state.db, tournament)
            .await?
            .try_into()?;
    if new_server {
        // It knows nothing yet, so it gets the whole history.
        service::EventConsumerService::create_or_update_event_consumer(&state.db, None).await?;
    }
    state.sync_running.store(saved.sync_data, Ordering::Relaxed);
    state.changed();
    Ok(saved)
}

/// Where players report their results on Turnier-TT Live, without the PIN.
#[tauri::command]
pub async fn report_url(state: State<'_, AppState>) -> AppResult<Option<String>> {
    let tournament = TournamentService::get_tournament(&state.db).await?;
    let uuid = tournament.as_ref().and_then(|t| t.uuid);
    let base = crate::sync::live_base(tournament.as_ref());
    Ok(uuid.map(|uuid| format!("{base}/tournament/{uuid}/melden")))
}

/// With the address and key as entered, saved or not.
#[tauri::command]
pub async fn test_connection(
    state: State<'_, AppState>,
    live_url: String,
    sync_token: String,
) -> AppResult<()> {
    let tournament = tournament::Model {
        live_url,
        sync_token,
        ..get_tournament(state).await?
    };
    crate::sync::test_connection(&tournament)
        .await
        .map_err(AppError::Invalid)
}

#[tauri::command]
pub async fn get_tournament(state: State<'_, AppState>) -> AppResult<tournament::Model> {
    TournamentService::get_tournament(&state.db)
        .await?
        .ok_or_else(|| AppError::NotFound("Tournament not found".into()))
}
