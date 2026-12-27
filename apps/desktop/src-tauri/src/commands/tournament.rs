use crate::app_state::{AppState, LiveProblem};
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
    let stopping = before
        .as_ref()
        .filter(|before| before.sync_data && !tournament.sync_data);
    let _sync = match new_server || stopping.is_some() {
        true => Some(state.sync_lock.lock().await),
        false => None,
    };
    if let Some(before) = stopping
        && before.self_scoring
    {
        // Or phones would go on taking results that nobody fetches.
        let closed = tournament::Model {
            self_scoring: false,
            ..before.clone()
        };
        TournamentService::create_or_update_tournament(&state.db, closed).await?;
        let _ = crate::sync::send_last(&state.db, &crate::sync::deletions_file(&state)).await;
    }
    let saved: tournament::Model =
        TournamentService::create_or_update_tournament(&state.db, tournament)
            .await?
            .try_into()?;
    if new_server {
        // It knows nothing yet, so it gets the whole history.
        service::EventConsumerService::create_or_update_event_consumer(&state.db, None).await?;
    }
    state.sync_running.store(saved.sync_data, Ordering::Relaxed);
    if !saved.sync_data {
        state.set_live_problem(None);
    }
    state.changed();
    Ok(saved)
}

#[tauri::command]
pub async fn get_live_problem(state: State<'_, AppState>) -> AppResult<Option<LiveProblem>> {
    Ok(state.live_problem.lock().unwrap().clone())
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
