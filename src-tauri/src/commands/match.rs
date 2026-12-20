use crate::app_state::AppState;
use crate::error::AppResult;
use entity::r#match;
use service::r#match::MatchService;
use service::{MatchDetails, ResultPreview, ResultService};
use tauri::State;

#[tauri::command]
pub async fn create_match(
    state: State<'_, AppState>,
    match_: r#match::Model,
) -> AppResult<r#match::Model> {
    let result = MatchService::create_match(&state.db, match_)
        .await?
        .try_into()?;
    state.changed();
    Ok(result)
}

#[tauri::command]
pub async fn get_all_matches(state: State<'_, AppState>) -> AppResult<Vec<MatchDetails>> {
    Ok(MatchService::get_all_matches(&state.db).await?)
}

#[tauri::command]
pub async fn get_all_matches_not_done(state: State<'_, AppState>) -> AppResult<Vec<MatchDetails>> {
    Ok(MatchService::get_all_matches_not_done(&state.db).await?)
}

#[tauri::command]
pub async fn get_all_matches_done(state: State<'_, AppState>) -> AppResult<Vec<MatchDetails>> {
    Ok(MatchService::get_all_matches_done(&state.db).await?)
}

#[tauri::command]
pub async fn get_matches_by_division_id(
    state: State<'_, AppState>,
    division_id: i32,
) -> AppResult<Vec<MatchDetails>> {
    Ok(MatchService::get_matches_by_division_id(&state.db, division_id).await?)
}

#[tauri::command]
pub async fn get_matches_by_division_id_not_done(
    state: State<'_, AppState>,
    division_id: i32,
) -> AppResult<Vec<MatchDetails>> {
    Ok(MatchService::get_matches_by_division_id_not_done(&state.db, division_id).await?)
}

#[tauri::command]
pub async fn get_matches_by_division_id_done(
    state: State<'_, AppState>,
    division_id: i32,
) -> AppResult<Vec<MatchDetails>> {
    Ok(MatchService::get_matches_by_division_id_done(&state.db, division_id).await?)
}

#[tauri::command]
pub async fn delete_matches_by_player_id_and_division_id(
    state: State<'_, AppState>,
    player_id: i32,
    division_id: i32,
) -> AppResult<()> {
    MatchService::delete_matches_by_player_id_and_division_id(&state.db, player_id, division_id)
        .await?;
    state.changed();
    Ok(())
}

#[tauri::command]
pub async fn delete_matches_by_division_id(
    state: State<'_, AppState>,
    division_id: i32,
) -> AppResult<()> {
    MatchService::delete_matches_by_division_id(&state.db, division_id).await?;
    state.changed();
    Ok(())
}

#[tauri::command]
pub async fn delete_matches_by_group_id(
    state: State<'_, AppState>,
    group_id: i32,
) -> AppResult<()> {
    MatchService::delete_matches_by_group_id(&state.db, group_id).await?;
    state.changed();
    Ok(())
}

#[tauri::command]
pub async fn update_match_by_id(
    state: State<'_, AppState>,
    id: i32,
    match_: r#match::Model,
) -> AppResult<r#match::Model> {
    let result = MatchService::update_match_by_id(&state.db, id, match_)
        .await?
        .try_into()?;
    state.changed();
    Ok(result)
}

#[tauri::command]
pub async fn get_matches_by_group_id(
    state: State<'_, AppState>,
    group_id: i32,
) -> AppResult<Vec<MatchDetails>> {
    Ok(MatchService::get_matches_by_group_id(&state.db, group_id).await?)
}

#[tauri::command]
pub async fn get_ko_matches_by_division_id(
    state: State<'_, AppState>,
    division_id: i32,
) -> AppResult<Vec<MatchDetails>> {
    Ok(MatchService::get_ko_matches_by_division_id(&state.db, division_id).await?)
}

#[tauri::command]
pub async fn delete_ko_matches_by_division_id(
    state: State<'_, AppState>,
    division_id: i32,
) -> AppResult<()> {
    MatchService::delete_ko_matches_by_division_id(&state.db, division_id).await?;
    state.changed();
    Ok(())
}

#[tauri::command]
pub async fn remove_all_players_from_ko_by_division_id(
    state: State<'_, AppState>,
    division_id: i32,
) -> AppResult<()> {
    MatchService::remove_all_players_from_ko_by_division_id(&state.db, division_id).await?;
    state.changed();
    Ok(())
}

#[tauri::command]
pub async fn preview_result(
    state: State<'_, AppState>,
    match_id: i32,
    input: String,
) -> AppResult<ResultPreview> {
    Ok(ResultService::preview(&state.db, match_id, &input).await?)
}

#[tauri::command]
pub async fn enter_result(
    state: State<'_, AppState>,
    match_id: i32,
    input: String,
) -> AppResult<()> {
    ResultService::enter_result(&state.db, match_id, &input).await?;
    state.changed();
    Ok(())
}
