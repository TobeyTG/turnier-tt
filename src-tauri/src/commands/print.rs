use crate::AppState;
use crate::error::{AppError, AppResult};
use crate::print::remove_file;
use serde::{Deserialize, Serialize};
use service::r#match::MatchService;
use service::{generate_match_pdf, generate_test_pdf};
use std::env;
use tauri::State;
use tauri_plugin_shell::ShellExt;

fn ensure_windows() -> AppResult<()> {
    if cfg!(windows) {
        Ok(())
    } else {
        Err(AppError::Print(
            "Printing is only supported on Windows".into(),
        ))
    }
}

async fn powershell(app_handle: &tauri::AppHandle, script: String) -> AppResult<String> {
    let output = app_handle
        .shell()
        .command("powershell")
        .args([script])
        .output()
        .await
        .map_err(|err| AppError::Print(err.to_string()))?;
    if output.status.success() {
        Ok(String::from_utf8_lossy(&output.stdout).into_owned())
    } else {
        Err(AppError::Print(
            String::from_utf8_lossy(&output.stderr).into_owned(),
        ))
    }
}

#[tauri::command]
pub async fn get_printers(app_handle: tauri::AppHandle) -> AppResult<String> {
    ensure_windows()?;
    powershell(
        &app_handle,
        "Get-Printer | Select-Object Name, DriverName, JobCount, PrintProcessor, PortName, ShareName, ComputerName, PrinterStatus, Shared, Type, Priority | ConvertTo-Json".into(),
    )
    .await
}

#[derive(Serialize, Deserialize, specta::Type)]
pub struct PrintOptions {
    pub id: String,
    pub path: String,
    pub print_setting: String,
    pub remove_after_print: bool,
}

#[tauri::command]
pub async fn print_pdf(app_handle: tauri::AppHandle, options: PrintOptions) -> AppResult<String> {
    ensure_windows()?;
    let target = if options.id.is_empty() {
        "-print-to-default".to_owned()
    } else {
        format!("-print-to {}", options.id)
    };
    let script = format!(
        "{}sm.exe {} {} -silent {}",
        env::temp_dir().display(),
        target,
        options.print_setting,
        options.path
    );
    let result = powershell(&app_handle, script).await;
    if options.remove_after_print {
        let _ = remove_file(&options.path);
    }
    result
}

#[tauri::command]
pub async fn generate_match_sheet(state: State<'_, AppState>, id: i32) -> AppResult<String> {
    ensure_windows()?;
    let details = MatchService::get_match_by_id(&state.db, id).await?;
    generate_match_pdf(details).map_err(|err| AppError::Print(err.to_string()))
}

#[tauri::command]
pub async fn generate_test_sheet() -> AppResult<String> {
    ensure_windows()?;
    generate_test_pdf().map_err(|err| AppError::Print(err.to_string()))
}
