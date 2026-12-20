use crate::app_state::AppState;
use crate::error::AppResult;
use ::entity::{group, player};
use rand::SeedableRng;
use rand::rngs::StdRng;
use service::{GroupService, GroupStageService, GroupStanding, StandingsService};
use tauri::State;

#[tauri::command]
pub async fn get_groups_by_division_id(
    state: State<'_, AppState>,
    division_id: i32,
) -> AppResult<Vec<group::Model>> {
    Ok(GroupService::get_groups_by_division_id(&state.db, division_id).await?)
}

#[tauri::command]
pub async fn get_group_by_id(
    state: State<'_, AppState>,
    id: i32,
) -> AppResult<Option<group::Model>> {
    Ok(GroupService::get_group_by_id(&state.db, id).await?)
}

#[tauri::command]
pub async fn get_group_standings(
    state: State<'_, AppState>,
    group_id: i32,
) -> AppResult<Vec<GroupStanding>> {
    Ok(StandingsService::group(state.db.as_ref(), group_id).await?)
}

#[tauri::command]
pub async fn setup_groups(
    state: State<'_, AppState>,
    division_id: i32,
    group_count: u32,
    qualifying_places: i32,
) -> AppResult<Vec<group::Model>> {
    let groups =
        GroupStageService::setup(&state.db, division_id, group_count, qualifying_places).await?;
    state.changed();
    Ok(groups)
}

#[tauri::command]
pub async fn draw_groups(state: State<'_, AppState>, division_id: i32) -> AppResult<()> {
    let mut rng = StdRng::from_rng(&mut rand::rng());
    GroupStageService::draw(&state.db, division_id, &mut rng).await?;
    state.changed();
    Ok(())
}

#[tauri::command]
pub async fn add_player_to_group(
    state: State<'_, AppState>,
    group_id: i32,
    player_id: i32,
) -> AppResult<()> {
    GroupStageService::add_player(&state.db, group_id, player_id).await?;
    state.changed();
    Ok(())
}

#[tauri::command]
pub async fn remove_player_from_group(
    state: State<'_, AppState>,
    group_id: i32,
    player_id: i32,
) -> AppResult<()> {
    GroupStageService::remove_player(&state.db, group_id, player_id).await?;
    state.changed();
    Ok(())
}

#[tauri::command]
pub async fn clear_groups(state: State<'_, AppState>, division_id: i32) -> AppResult<()> {
    GroupStageService::clear(&state.db, division_id).await?;
    state.changed();
    Ok(())
}

#[tauri::command]
pub async fn delete_groups(state: State<'_, AppState>, division_id: i32) -> AppResult<()> {
    GroupStageService::delete(&state.db, division_id).await?;
    state.changed();
    Ok(())
}

#[tauri::command]
pub async fn get_players_without_group(
    state: State<'_, AppState>,
    division_id: i32,
) -> AppResult<Vec<player::Model>> {
    Ok(GroupStageService::players_without_group(&state.db, division_id).await?)
}
