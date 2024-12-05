use crate::app_state::AppState;
use entity::r#match;
use service::r#match::MatchService;
use tauri::State;

#[tauri::command]
pub async fn create_match(
    state: State<'_, AppState>,
    match_: r#match::Model,
) -> Result<r#match::Model, String> {
    let db = &state.db;
    let result = MatchService::create_match(db, match_).await;
    match result {
        Ok(active_model) => match active_model.try_into() {
            Ok(created_match) => Ok(created_match),
            Err(e) => Err(format!("Error converting ActiveModel to Model: {}", e)),
        },
        Err(err) => Err(format!("Error creating match: {}", err)),
    }
}

#[tauri::command]
pub async fn get_all_matches(
    state: State<'_, AppState>,
) -> Result<
    Vec<(
        entity::r#match::Model,
        Option<entity::player::Model>,
        Option<entity::player::Model>,
        Option<entity::group::Model>,
        Option<entity::division::Model>,
        Vec<entity::set::Model>,
    )>,
    String,
> {
    let db = &state.db;
    let result = MatchService::get_all_matches(db).await;
    match result {
        Ok(entities) => Ok(entities),
        Err(err) => Err(format!("Error getting all matches: {}", err)),
    }
}

#[tauri::command]
pub async fn get_all_matches_not_done(
    state: State<'_, AppState>,
) -> Result<
    Vec<(
        entity::r#match::Model,
        Option<entity::player::Model>,
        Option<entity::player::Model>,
        Option<entity::group::Model>,
        Option<entity::division::Model>,
        Vec<entity::set::Model>,
    )>,
    String,
> {
    let db = &state.db;
    let result = MatchService::get_all_matches_not_done(db).await;
    match result {
        Ok(entities) => Ok(entities),
        Err(err) => Err(format!("Error getting all matches: {}", err)),
    }
}

#[tauri::command]
pub async fn get_all_matches_done(
    state: State<'_, AppState>,
) -> Result<
    Vec<(
        entity::r#match::Model,
        Option<entity::player::Model>,
        Option<entity::player::Model>,
        Option<entity::group::Model>,
        Option<entity::division::Model>,
        Vec<entity::set::Model>,
    )>,
    String,
> {
    let db = &state.db;
    let result = MatchService::get_all_matches_done(db).await;
    match result {
        Ok(entities) => Ok(entities),
        Err(err) => Err(format!("Error getting all matches: {}", err)),
    }
}

#[tauri::command]
pub async fn get_matches_by_division_id(
    state: State<'_, AppState>,
    division_id: i32,
) -> Result<
    Vec<(
        entity::r#match::Model,
        Option<entity::player::Model>,
        Option<entity::player::Model>,
        Option<entity::group::Model>,
        Option<entity::division::Model>,
        Vec<entity::set::Model>,
    )>,
    String,
> {
    let db = &state.db;
    let result = MatchService::get_matches_by_division_id(db, division_id).await;
    match result {
        Ok(entities) => Ok(entities),
        Err(err) => Err(format!("Error getting matches by division id: {}", err)),
    }
}

#[tauri::command]
pub async fn get_matches_by_division_id_not_done(
    state: State<'_, AppState>,
    division_id: i32,
) -> Result<
    Vec<(
        entity::r#match::Model,
        Option<entity::player::Model>,
        Option<entity::player::Model>,
        Option<entity::group::Model>,
        Option<entity::division::Model>,
        Vec<entity::set::Model>,
    )>,
    String,
> {
    let db = &state.db;
    let result = MatchService::get_matches_by_division_id_not_done(db, division_id).await;
    match result {
        Ok(entities) => Ok(entities),
        Err(err) => Err(format!("Error getting matches by division id: {}", err)),
    }
}

#[tauri::command]
pub async fn get_matches_by_division_id_done(
    state: State<'_, AppState>,
    division_id: i32,
) -> Result<
    Vec<(
        entity::r#match::Model,
        Option<entity::player::Model>,
        Option<entity::player::Model>,
        Option<entity::group::Model>,
        Option<entity::division::Model>,
        Vec<entity::set::Model>,
    )>,
    String,
> {
    let db = &state.db;
    let result = MatchService::get_matches_by_division_id_done(db, division_id).await;
    match result {
        Ok(entities) => Ok(entities),
        Err(err) => Err(format!("Error getting matches by division id: {}", err)),
    }
}

#[tauri::command]
pub async fn delete_matches_by_player_id_and_division_id(
    state: State<'_, AppState>,
    player_id: i32,
    division_id: i32,
) -> Result<(), String> {
    let db = &state.db;
    match MatchService::delete_matches_by_player_id_and_division_id(db, player_id, division_id)
        .await
    {
        Ok(_) => Ok(()),
        Err(err) => Err(format!(
            "Error deleting matches by player id and division id: {}",
            err
        )),
    }
}

#[tauri::command]
pub async fn delete_matches_by_division_id(
    state: State<'_, AppState>,
    division_id: i32,
) -> Result<(), String> {
    let db = &state.db;
    match MatchService::delete_matches_by_division_id(db, division_id).await {
        Ok(_) => Ok(()),
        Err(err) => Err(format!("Error deleting matches by division id: {}", err)),
    }
}

#[tauri::command]
pub async fn delete_matches_by_group_id(
    state: State<'_, AppState>,
    group_id: i32,
) -> Result<(), String> {
    let db = &state.db;
    match MatchService::delete_matches_by_group_id(db, group_id).await {
        Ok(_) => Ok(()),
        Err(err) => Err(format!("Error deleting matches by group id: {}", err)),
    }
}

#[tauri::command]
pub async fn update_match_by_id(
    state: State<'_, AppState>,
    id: i32,
    match_: entity::r#match::Model,
) -> Result<entity::r#match::Model, String> {
    let db = &state.db;
    let result = MatchService::update_match_by_id(db, id, match_).await;
    match result {
        Ok(active_model) => match active_model.try_into() {
            Ok(updated_match) => Ok(updated_match),
            Err(e) => Err(format!("Error converting ActiveModel to Model: {}", e)),
        },
        Err(err) => Err(format!("Error updating match by id: {}", err)),
    }
}

#[tauri::command]
pub async fn get_matches_by_group_id(
    state: State<'_, AppState>,
    group_id: i32,
) -> Result<
    Vec<(
        entity::r#match::Model,
        Option<entity::player::Model>,
        Option<entity::player::Model>,
        Option<entity::group::Model>,
        Option<entity::division::Model>,
        Vec<entity::set::Model>,
    )>,
    String,
> {
    let db = &state.db;
    let result = MatchService::get_matches_by_group_id(db, group_id).await;
    match result {
        Ok(entities) => Ok(entities),
        Err(err) => Err(format!("Error getting matches by group id: {}", err)),
    }
}

#[tauri::command]
pub async fn get_ko_matches_by_division_id(
    state: State<'_, AppState>,
    division_id: i32,
) -> Result<
    Vec<(
        entity::r#match::Model,
        Option<entity::player::Model>,
        Option<entity::player::Model>,
        Option<entity::group::Model>,
        Option<entity::division::Model>,
        Vec<entity::set::Model>,
    )>,
    String,
> {
    let db = &state.db;
    let result = MatchService::get_ko_matches_by_division_id(db, division_id).await;
    match result {
        Ok(entities) => Ok(entities),
        Err(err) => Err(format!(
            "Error getting all ko matches by division id: {}",
            err
        )),
    }
}

#[tauri::command]
pub async fn delete_ko_matches_by_division_id(
    state: State<'_, AppState>,
    division_id: i32,
) -> Result<(), String> {
    let db = &state.db;
    match MatchService::delete_ko_matches_by_division_id(db, division_id).await {
        Ok(_) => Ok(()),
        Err(err) => Err(format!("Error deleting ko matches by division id: {}", err)),
    }
}

#[tauri::command]
pub async fn remove_all_players_from_ko_by_division_id(
    state: State<'_, AppState>,
    division_id: i32,
) -> Result<(), String> {
    let db = &state.db;
    match MatchService::remove_all_players_from_ko_by_division_id(db, division_id).await {
        Ok(_) => Ok(()),
        Err(err) => Err(format!(
            "Error removing all players from ko matches by division id: {}",
            err
        )),
    }
}

#[tauri::command]
pub async fn get_match_by_id(
    state: State<'_, AppState>,
    id: i32,
) -> Result<
    (
        entity::r#match::Model,
        Option<entity::player::Model>,
        Option<entity::player::Model>,
        Option<entity::group::Model>,
        Option<entity::division::Model>,
        Vec<entity::set::Model>,
    ),
    String,
> {
    let db = &state.db;
    let result = MatchService::get_match_by_id(db, id).await;

    match result {
        Ok(entities) => Ok(entities),
        Err(err) => Err(format!("Error getting match by id: {}", err)),
    }
}

#[tauri::command]
pub async fn count_all_group_matches_by_division_id_not_done(
    state: State<'_, AppState>,
    division_id: i32,
) -> Result<u64, String> {
    let db = &state.db;
    match MatchService::count_all_group_matches_by_division_id_not_done(db, division_id).await {
        Ok(count) => Ok(count),
        Err(err) => Err(format!("Error fetching count of group matches: {}", err)),
    }
}
