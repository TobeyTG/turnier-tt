use crate::app_state::AppState;
use crate::error::{AppError, AppResult};
use ::entity::player;
use service::{Candidate, PlayerDivisionService, PlayerImport, PlayerService};
use tauri::State;

#[tauri::command]
pub async fn get_players(state: State<'_, AppState>) -> AppResult<Vec<player::Model>> {
    Ok(PlayerService::get_all_players(&state.db).await?)
}

#[tauri::command]
pub async fn save_player(
    state: State<'_, AppState>,
    id: Option<i32>,
    player: player::Model,
    division_ids: Vec<i32>,
) -> AppResult<player::Model> {
    let player = PlayerService::save(&state.db, id, player, division_ids).await?;
    state.changed();
    Ok(player)
}

/// Players who are not in the Spielklasse yet, with the reason if they may not join.
#[tauri::command]
pub async fn get_candidates(
    state: State<'_, AppState>,
    division_id: i32,
) -> AppResult<Vec<Candidate>> {
    Ok(PlayerService::candidates(&state.db, division_id).await?)
}

#[tauri::command]
pub async fn enroll_players(
    state: State<'_, AppState>,
    division_id: i32,
    player_ids: Vec<i32>,
) -> AppResult<u32> {
    let count = PlayerService::enroll_all(&state.db, division_id, player_ids).await?;
    state.changed();
    Ok(count as u32)
}

#[tauri::command]
pub async fn import_players(state: State<'_, AppState>, rows: Vec<PlayerImport>) -> AppResult<u32> {
    let count = PlayerService::import(&state.db, rows).await?;
    state.changed();
    Ok(count as u32)
}

/// Takes over the participant file from click-TT (`Turnierteilnehmer.xml`), as its raw bytes.
#[tauri::command]
pub async fn import_clicktt(
    state: State<'_, AppState>,
    file: Vec<u8>,
) -> AppResult<service::clicktt::ClickTtImport> {
    let parsed = service::clicktt::parse(&file).map_err(AppError::Invalid)?;
    let summary = service::clicktt::import(&state.db, parsed).await?;
    state.changed();
    Ok(summary)
}

/// The imported click-TT file with every finished match, for click-TT's result import; None
/// before a click-TT import.
#[tauri::command]
pub async fn export_clicktt(
    state: State<'_, AppState>,
    only_singles: bool,
) -> AppResult<Option<service::clicktt::ClickTtExport>> {
    Ok(service::clicktt::export(&state.db, only_singles).await?)
}

/// Takes a single or a pair out of a Spielklasse that has no matches for them in a bracket.
#[tauri::command]
pub async fn leave_division(
    state: State<'_, AppState>,
    player_id: i32,
    division_id: i32,
) -> AppResult<()> {
    PlayerService::leave_division(&state.db, player_id, division_id).await?;
    state.changed();
    Ok(())
}

/// The cash desk: players paid, or their payment is cancelled.
#[tauri::command]
pub async fn set_paid(
    state: State<'_, AppState>,
    player_ids: Vec<i32>,
    paid: bool,
) -> AppResult<()> {
    PlayerService::set_paid(&state.db, player_ids, paid).await?;
    state.changed();
    Ok(())
}

/// Numbers the players without a start number; returns how many got one.
#[tauri::command]
pub async fn assign_start_numbers(state: State<'_, AppState>) -> AppResult<u32> {
    let count = PlayerService::assign_start_numbers(&state.db).await?;
    state.changed();
    Ok(count as u32)
}

#[tauri::command]
pub async fn clear_start_numbers(state: State<'_, AppState>) -> AppResult<()> {
    PlayerService::clear_start_numbers(&state.db).await?;
    state.changed();
    Ok(())
}

#[tauri::command]
pub async fn delete_player_by_id(state: State<'_, AppState>, id: i32) -> AppResult<()> {
    PlayerService::delete_player_by_id(&state.db, id).await?;
    state.changed();
    Ok(())
}

#[tauri::command]
pub async fn get_players_by_division_id(
    state: State<'_, AppState>,
    division_id: i32,
) -> AppResult<Vec<player::Model>> {
    Ok(PlayerDivisionService::get_players_by_division_id(&state.db, division_id).await?)
}

/// Replaces the player list to register from (nuLiga/click-TT download).
#[tauri::command]
pub async fn import_roster(
    state: State<'_, AppState>,
    rows: Vec<::entity::roster::Model>,
) -> AppResult<u32> {
    Ok(service::RosterService::replace(&state.db, rows).await? as u32)
}

#[tauri::command]
pub async fn roster_size(state: State<'_, AppState>) -> AppResult<u32> {
    Ok(service::RosterService::count(&state.db).await? as u32)
}

#[tauri::command]
pub async fn search_roster(
    state: State<'_, AppState>,
    query: String,
) -> AppResult<Vec<::entity::roster::Model>> {
    Ok(service::RosterService::search(&state.db, &query).await?)
}

/// A late entry pays the classes' late registration fees on top.
#[tauri::command]
pub async fn set_late(state: State<'_, AppState>, player_id: i32, late: bool) -> AppResult<()> {
    PlayerService::set_late(&state.db, player_id, late).await?;
    state.changed();
    Ok(())
}
