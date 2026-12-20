use crate::app_state::AppState;
use crate::error::AppResult;
use entity::r#match;
use service::r#match::MatchService;
use service::{MatchDetails, ResultPreview, ResultService};
use tauri::State;

#[tauri::command]
pub async fn get_all_matches_not_done(state: State<'_, AppState>) -> AppResult<Vec<MatchDetails>> {
    Ok(MatchService::get_all_matches_not_done(&state.db).await?)
}

#[tauri::command]
pub async fn get_all_matches_done(state: State<'_, AppState>) -> AppResult<Vec<MatchDetails>> {
    Ok(MatchService::get_all_matches_done(&state.db).await?)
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
pub async fn get_ko_matches_by_division_id(
    state: State<'_, AppState>,
    division_id: i32,
) -> AppResult<Vec<MatchDetails>> {
    Ok(MatchService::get_ko_matches_by_division_id(&state.db, division_id).await?)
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
