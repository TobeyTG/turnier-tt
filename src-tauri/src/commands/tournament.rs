use crate::app_state::AppState;
use crate::sync;
use ::entity::tournament;
use service::TournamentService;
use std::sync::atomic::Ordering;
use std::sync::Arc;
use tauri::State;

#[tauri::command]
pub async fn create_or_update_tournament(
    state: State<'_, AppState>,
    tournament: tournament::Model,
) -> Result<tournament::Model, String> {
    let db = &state.db;
    let result = TournamentService::create_or_update_tournament(db, tournament).await;
    match result {
        Ok(active_model) => match TryInto::<tournament::Model>::try_into(active_model) {
            Ok(created_tournament) => {
                if created_tournament.sync_data {
                    let state_clone = Arc::new(state.inner());
                    state_clone.sync_running.store(true, Ordering::Relaxed);
                    sync::start_sync_thread(state_clone).await;
                } else {
                    state.sync_running.store(false, Ordering::Relaxed);
                }

                Ok(created_tournament)
            }
            Err(e) => Err(format!("Error converting ActiveModel to Model: {}", e)),
        },
        Err(err) => Err(format!("Error creating tournament: {}", err)),
    }
}

#[tauri::command]
pub async fn get_tournament(state: State<'_, AppState>) -> Result<tournament::Model, String> {
    let db = &state.db;
    let result = TournamentService::get_tournament(db).await;
    match result {
        Ok(Some(tournament)) => Ok(tournament),
        Ok(None) => Err("Tournament not found".to_string()),
        Err(err) => Err(format!("Error getting tournament: {}", err)),
    }
}
