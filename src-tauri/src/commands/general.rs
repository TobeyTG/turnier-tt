use crate::app_state::AppState;
use service::general::GeneralService;
use tauri::State;

#[tauri::command]
pub async fn truncate_all_tables(state: State<'_, AppState>) -> Result<String, String> {
    let db = &state.db;
    GeneralService::truncate_all_tables(db).await
}
