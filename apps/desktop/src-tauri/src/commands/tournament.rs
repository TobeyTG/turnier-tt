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
    let saved: tournament::Model =
        TournamentService::create_or_update_tournament(&state.db, tournament)
            .await?
            .try_into()?;
    state.sync_running.store(saved.sync_data, Ordering::Relaxed);
    state.changed();
    Ok(saved)
}

/// Where players report their results on Turnier-TT Live, without the PIN; None without a Live server.
#[tauri::command]
pub async fn report_url(state: State<'_, AppState>) -> AppResult<Option<String>> {
    let tournament = TournamentService::get_tournament(&state.db).await?;
    let uuid = tournament.as_ref().and_then(|t| t.uuid);
    Ok(crate::sync::live_base(tournament.as_ref())
        .zip(uuid)
        .map(|(base, uuid)| format!("{base}/tournament/{uuid}/melden")))
}

/// The Live address built into the app at the host, shown in the settings while no own one is entered.
#[tauri::command]
pub async fn default_live_url(_state: State<'_, AppState>) -> AppResult<Option<String>> {
    Ok(crate::sync::default_live_base())
}

#[tauri::command]
pub async fn get_tournament(state: State<'_, AppState>) -> AppResult<tournament::Model> {
    TournamentService::get_tournament(&state.db)
        .await?
        .ok_or_else(|| AppError::NotFound("Tournament not found".into()))
}
