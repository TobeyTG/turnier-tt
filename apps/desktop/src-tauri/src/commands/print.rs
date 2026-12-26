use crate::AppState;
use crate::error::{AppError, AppResult};
use printing::{PrintError, PrinterInfo, Sheet, SheetSize};
use serde::Serialize;
use service::r#match::MatchService;
use service::{blank_sheet, sample_sheet, score_sheet};
use tauri::State;

// The network mode hands the state to every command the host runs, also to those that need none.

#[derive(Serialize, specta::Type)]
pub struct Printers {
    /// Printing without a dialog works here: always on Windows, elsewhere with CUPS installed.
    supported: bool,
    printers: Vec<PrinterInfo>,
}

/// A printer that does not answer holds up the call, so it runs beside the async tasks.
async fn blocking<T: Send + 'static>(
    call: impl FnOnce() -> Result<T, PrintError> + Send + 'static,
) -> AppResult<T> {
    tauri::async_runtime::spawn_blocking(call)
        .await
        .map_err(|err| AppError::Print(err.to_string()))?
        .map_err(AppError::from)
}

async fn print(sheet: Sheet, printer: String) -> AppResult<()> {
    blocking(move || printing::print(&sheet, &printer)).await
}

#[tauri::command]
pub async fn get_printers(_state: State<'_, AppState>) -> AppResult<Printers> {
    let printers = blocking(printing::printers).await?;
    Ok(Printers {
        supported: printers.is_some(),
        printers: printers.unwrap_or_default(),
    })
}

/// Prints the match's A6 score sheet without a dialog. In the network mode on the host.
#[tauri::command]
pub async fn print_match_sheet(
    state: State<'_, AppState>,
    id: i32,
    printer: String,
) -> AppResult<()> {
    let details = MatchService::get_match_by_id(&state.db, id).await?;
    print(score_sheet(&details, SheetSize::A6), printer).await?;
    MatchService::mark_sheets_printed(&state.db, &[id]).await?;
    state.changed();
    Ok(())
}

/// The sheets of these matches for the print view.
#[tauri::command]
pub async fn get_score_sheets(
    state: State<'_, AppState>,
    match_ids: Vec<i32>,
    size: SheetSize,
) -> AppResult<Vec<Sheet>> {
    let matches = MatchService::get_matches_by_ids(&state.db, &match_ids).await?;
    Ok(matches.iter().map(|m| score_sheet(m, size)).collect())
}

#[derive(Serialize, specta::Type)]
pub struct SheetTemplates {
    blank: Sheet,
    sample: Sheet,
}

#[tauri::command]
pub fn get_sheet_templates(size: SheetSize) -> SheetTemplates {
    SheetTemplates {
        blank: blank_sheet(size),
        sample: sample_sheet(size),
    }
}

#[tauri::command]
pub async fn print_test_sheet(_state: State<'_, AppState>, printer: String) -> AppResult<()> {
    print(sample_sheet(SheetSize::A6), printer).await
}
