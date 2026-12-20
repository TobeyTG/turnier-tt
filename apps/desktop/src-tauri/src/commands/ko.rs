use crate::app_state::AppState;
use crate::error::AppResult;
use rand::SeedableRng;
use rand::rngs::StdRng;
use service::{KoDrawMode, KoEntrant, KoService};
use tauri::State;

#[tauri::command]
pub async fn get_ko_entrants(
    state: State<'_, AppState>,
    division_id: i32,
) -> AppResult<Vec<KoEntrant>> {
    Ok(KoService::entrants(state.db.as_ref(), division_id).await?)
}

#[tauri::command]
pub async fn draw_ko(
    state: State<'_, AppState>,
    division_id: i32,
    mode: KoDrawMode,
) -> AppResult<()> {
    let mut rng = StdRng::from_rng(&mut rand::rng());
    KoService::draw(&state.db, division_id, mode, &mut rng).await?;
    state.changed();
    Ok(())
}

#[tauri::command]
pub async fn delete_ko(state: State<'_, AppState>, division_id: i32) -> AppResult<()> {
    KoService::delete(&state.db, division_id).await?;
    state.changed();
    Ok(())
}
