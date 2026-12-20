use crate::app_state::AppState;
use crate::error::AppResult;
use ::entity::group;
use service::{GroupService, GroupStanding, StandingsService};
use tauri::State;

#[tauri::command]
pub async fn create_groups(
    state: State<'_, AppState>,
    division_id: i32,
    group_count: i32,
) -> AppResult<Vec<group::Model>> {
    let groups = GroupService::create_groups(&state.db, division_id, group_count).await?;
    let result = groups
        .into_iter()
        .map(TryInto::try_into)
        .collect::<Result<_, _>>()?;
    state.changed();
    Ok(result)
}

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
pub async fn remove_all_players_from_division_groups(
    state: State<'_, AppState>,
    division_id: i32,
) -> AppResult<()> {
    GroupService::remove_all_players_from_division_groups(&state.db, division_id).await?;
    state.changed();
    Ok(())
}

#[tauri::command]
pub async fn delete_all_groups_by_division_id(
    state: State<'_, AppState>,
    division_id: i32,
) -> AppResult<()> {
    GroupService::delete_all_groups_by_division_id(&state.db, division_id).await?;
    state.changed();
    Ok(())
}

#[tauri::command]
pub async fn get_group_standings(
    state: State<'_, AppState>,
    group_id: i32,
) -> AppResult<Vec<GroupStanding>> {
    Ok(StandingsService::group(state.db.as_ref(), group_id).await?)
}
