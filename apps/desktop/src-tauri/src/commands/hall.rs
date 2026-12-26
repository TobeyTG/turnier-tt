use crate::app_state::AppState;
use crate::error::AppResult;
use ::entity::hall_table;
use service::{HallService, TablePosition};
use tauri::State;

#[tauri::command]
pub async fn get_hall_tables(state: State<'_, AppState>) -> AppResult<Vec<hall_table::Model>> {
    Ok(HallService::tables(state.db.as_ref()).await?)
}

/// A locked table gets no matches until it is unlocked again.
#[tauri::command]
pub async fn set_table_locked(
    state: State<'_, AppState>,
    number: i32,
    locked: bool,
) -> AppResult<()> {
    HallService::set_locked(&state.db, number, locked).await?;
    state.changed();
    Ok(())
}

/// Where the tables stand in the hall; empty for the order of their numbers.
#[tauri::command]
pub async fn arrange_tables(
    state: State<'_, AppState>,
    positions: Vec<TablePosition>,
) -> AppResult<()> {
    HallService::arrange(&state.db, positions).await?;
    state.changed();
    Ok(())
}

/// Moves one table in the layout of the hall; `shown` is the layout the user sees.
#[tauri::command]
pub async fn move_table(
    state: State<'_, AppState>,
    table: TablePosition,
    shown: Vec<TablePosition>,
) -> AppResult<()> {
    HallService::move_table(&state.db, table, shown).await?;
    state.changed();
    Ok(())
}
