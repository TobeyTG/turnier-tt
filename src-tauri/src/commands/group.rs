use crate::app_state::AppState;
use ::entity::group;
use service::GroupService;
use tauri::State;

#[tauri::command]
pub async fn create_groups(
    state: State<'_, AppState>,
    division_id: i32,
    group_count: i32,
    qualifying_places: i32,
) -> Result<Vec<group::Model>, String> {
    let db = &state.db;

    let result = GroupService::create_groups(db, division_id, group_count, qualifying_places).await;

    match result {
        Ok(active_groups) => {
            let mut created_groups = Vec::new();
            for active_group in active_groups {
                match active_group.try_into() {
                    Ok(group) => created_groups.push(group),
                    Err(e) => return Err(format!("Error converting ActiveModel to Model: {}", e)),
                }
            }
            Ok(created_groups)
        }
        Err(err) => Err(format!("Error creating groups: {}", err)),
    }
}

#[tauri::command]
pub async fn get_groups_by_division_id(
    state: State<'_, AppState>,
    division_id: i32,
) -> Result<Vec<group::Model>, String> {
    let db = &state.db;
    let result = GroupService::get_groups_by_division_id(db, division_id).await;
    match result {
        Ok(groups) => Ok(groups),
        Err(err) => Err(format!("Error getting groups: {}", err)),
    }
}

#[tauri::command]
pub async fn get_group_by_id(
    state: State<'_, AppState>,
    id: i32,
) -> Result<Option<group::Model>, String> {
    let db = &state.db;
    let result = GroupService::get_group_by_id(db, id).await;
    match result {
        Ok(group) => Ok(group),
        Err(err) => Err(format!("Error getting player: {}", err)),
    }
}

#[tauri::command]
pub async fn remove_all_players_from_division_groups(
    state: State<'_, AppState>,
    division_id: i32,
) -> Result<(), String> {
    let db = &state.db;
    match GroupService::remove_all_players_from_division_groups(db, division_id).await {
        Ok(_) => Ok(()),
        Err(err) => Err(format!(
            "Error removing players from groups of the division: {}",
            err
        )),
    }
}

#[tauri::command]
pub async fn delete_all_groups_by_division_id(
    state: State<'_, AppState>,
    division_id: i32,
) -> Result<(), String> {
    let db = &state.db;
    match GroupService::delete_all_groups_by_division_id(db, division_id).await {
        Ok(_) => Ok(()),
        Err(err) => Err(format!("Error deleting groups: {}", err)),
    }
}
