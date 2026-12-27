use crate::app_state::{AppState, LiveProblem};
use crate::error::{AppError, AppResult};
use ::entity::tournament;
use serde::{Deserialize, Serialize};
use service::TournamentService;
use std::sync::atomic::Ordering;
use tauri::State;
use uuid::Uuid;

/// Only what is set changes.
#[derive(Deserialize, Default, specta::Type)]
#[serde(default)]
pub struct TournamentChange {
    pub name: Option<String>,
    pub place: Option<String>,
    pub table_number: Option<i32>,
    pub print_on_shout: Option<bool>,
    pub printer: Option<String>,
    pub sync_data: Option<bool>,
    pub sync_token: Option<String>,
    pub live_url: Option<String>,
    pub self_scoring: Option<bool>,
}

impl TournamentChange {
    fn apply(self, before: tournament::Model) -> tournament::Model {
        tournament::Model {
            name: self.name.unwrap_or(before.name),
            place: self.place.unwrap_or(before.place),
            table_number: self.table_number.unwrap_or(before.table_number),
            print_on_shout: self.print_on_shout.unwrap_or(before.print_on_shout),
            printer: self.printer.unwrap_or(before.printer),
            sync_data: self.sync_data.unwrap_or(before.sync_data),
            sync_token: self.sync_token.unwrap_or(before.sync_token),
            live_url: self.live_url.unwrap_or(before.live_url),
            self_scoring: self.self_scoring.unwrap_or(before.self_scoring),
            ..before
        }
    }
}

#[derive(Serialize, specta::Type)]
pub struct ChangedTournament {
    pub tournament: tournament::Model,
    /// The transmission stopped before Turnier-TT Live got the last changes.
    pub live_missed: bool,
}

/// `uuid` is the tournament on the screen: a restored backup may have replaced it meanwhile.
#[tauri::command]
pub async fn change_tournament(
    state: State<'_, AppState>,
    uuid: Uuid,
    change: TournamentChange,
) -> AppResult<ChangedTournament> {
    let _change = state.tournament_lock.lock().await;
    let before = TournamentService::get_tournament(&state.db)
        .await?
        .filter(|before| before.uuid == Some(uuid))
        .ok_or_else(|| {
            AppError::Invalid(
                "Nicht gespeichert: Inzwischen ist ein anderes Turnier geöffnet.".into(),
            )
        })?;
    let after = change.apply(before.clone());
    let saved = save(&state, &before, after).await;
    if saved.is_err() {
        state
            .sync_running
            .store(before.sync_data, Ordering::Relaxed);
    }
    saved
}

async fn save(
    state: &AppState,
    before: &tournament::Model,
    after: tournament::Model,
) -> AppResult<ChangedTournament> {
    let new_server = crate::sync::live_base(Some(before)) != crate::sync::live_base(Some(&after));
    let stopping = before.sync_data && !after.sync_data;
    if stopping {
        // First, so that the workers do not begin another request while this waits for the lock.
        state.sync_running.store(false, Ordering::Relaxed);
    }
    let _sync = match new_server || stopping {
        true => Some(state.sync_lock.lock().await),
        false => None,
    };
    let live_missed = stopping && !crate::sync::close_on_live(state, before).await;
    let saved: tournament::Model = TournamentService::create_or_update_tournament(&state.db, after)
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
    Ok(ChangedTournament {
        tournament: saved,
        live_missed,
    })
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
