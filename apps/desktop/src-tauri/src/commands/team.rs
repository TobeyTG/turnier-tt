use crate::app_state::AppState;
use crate::error::AppResult;
use service::team::{Balance, Lineup, Team, TeamMatch, TeamService};
use tauri::State;

#[tauri::command]
pub async fn get_teams(state: State<'_, AppState>, division_id: i32) -> AppResult<Vec<Team>> {
    Ok(TeamService::teams(&*state.db, division_id).await?)
}

/// Creates (`id` None) or updates a team of the class with its players in lineup order.
#[tauri::command]
pub async fn save_team(
    state: State<'_, AppState>,
    division_id: i32,
    id: Option<i32>,
    name: String,
    club: Option<String>,
    player_ids: Vec<i32>,
) -> AppResult<i32> {
    let id = TeamService::save(&state.db, division_id, id, name, club, player_ids).await?;
    state.changed();
    Ok(id)
}

#[tauri::command]
pub async fn get_team_match(state: State<'_, AppState>, match_id: i32) -> AppResult<TeamMatch> {
    Ok(TeamService::team_match(&*state.db, match_id).await?)
}

/// The lineup of one side of a team match: 1 home, 2 away.
#[tauri::command]
pub async fn set_team_lineup(
    state: State<'_, AppState>,
    match_id: i32,
    side: i32,
    lineup: Lineup,
) -> AppResult<()> {
    TeamService::set_lineup(&state.db, match_id, side, lineup).await?;
    state.changed();
    Ok(())
}

#[tauri::command]
pub async fn enter_team_game(
    state: State<'_, AppState>,
    match_id: i32,
    number: i32,
    input: String,
) -> AppResult<()> {
    TeamService::enter_game(&state.db, match_id, number, &input).await?;
    state.changed();
    Ok(())
}

#[tauri::command]
pub async fn clear_team_game(
    state: State<'_, AppState>,
    match_id: i32,
    number: i32,
) -> AppResult<()> {
    TeamService::clear_game(&state.db, match_id, number).await?;
    state.changed();
    Ok(())
}

/// Every player's singles and doubles for their team in the class.
#[tauri::command]
pub async fn get_team_balances(
    state: State<'_, AppState>,
    division_id: i32,
) -> AppResult<Vec<Balance>> {
    Ok(TeamService::balances(&state.db, division_id).await?)
}
