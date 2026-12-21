use crate::app_state::AppState;
use crate::error::AppResult;
use service::r#match::{MatchService, PlanSlot};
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
pub async fn plan_matches(state: State<'_, AppState>, slots: Vec<PlanSlot>) -> AppResult<()> {
    MatchService::plan(&state.db, slots).await?;
    state.changed();
    Ok(())
}

#[tauri::command]
pub async fn assign_table(
    state: State<'_, AppState>,
    match_id: i32,
    table: Option<String>,
) -> AppResult<()> {
    MatchService::assign_table(&state.db, match_id, table).await?;
    state.changed();
    Ok(())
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

/// The opponent did not play (w.o.).
#[tauri::command]
pub async fn enter_walkover(
    state: State<'_, AppState>,
    match_id: i32,
    winner: service::Side,
) -> AppResult<()> {
    ResultService::enter_walkover(&state.db, match_id, winner).await?;
    state.changed();
    Ok(())
}

/// The player withdrew (injury) and loses all remaining matches by walkover. Cannot be undone.
#[tauri::command]
pub async fn withdraw_player(
    state: State<'_, AppState>,
    division_id: i32,
    player_id: i32,
) -> AppResult<()> {
    ResultService::withdraw(&state.db, division_id, player_id).await?;
    state.changed();
    Ok(())
}

#[tauri::command]
pub async fn set_direct_ko(
    state: State<'_, AppState>,
    division_id: i32,
    player_id: i32,
    direct_ko: bool,
) -> AppResult<()> {
    service::PlayerDivisionService::set_direct_ko(&state.db, division_id, player_id, direct_ko)
        .await?;
    state.changed();
    Ok(())
}

/// Remembers that the certificates of a class were printed.
#[tauri::command]
pub async fn mark_certificates_printed(
    state: State<'_, AppState>,
    division_id: i32,
) -> AppResult<()> {
    use sea_orm::{ColumnTrait, EntityTrait, QueryFilter, sea_query::Expr};
    entity::division::Entity::update_many()
        .col_expr(
            entity::division::Column::CertificatesPrinted,
            Expr::value(true),
        )
        .filter(entity::division::Column::Id.eq(division_id))
        .exec(state.db.as_ref())
        .await?;
    state.changed();
    Ok(())
}

/// Remembers that these score sheets went to the printer.
#[tauri::command]
pub async fn mark_sheets_printed(state: State<'_, AppState>, match_ids: Vec<i32>) -> AppResult<()> {
    use sea_orm::{ColumnTrait, EntityTrait, QueryFilter, sea_query::Expr};
    entity::r#match::Entity::update_many()
        .col_expr(entity::r#match::Column::SheetPrinted, Expr::value(true))
        .filter(entity::r#match::Column::Id.is_in(match_ids))
        .exec(state.db.as_ref())
        .await?;
    state.changed();
    Ok(())
}

#[tauri::command]
pub async fn get_match(state: State<'_, AppState>, id: i32) -> AppResult<MatchDetails> {
    Ok(MatchService::get_match_by_id(&state.db, id).await?)
}
