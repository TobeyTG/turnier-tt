use crate::AppState;
use crate::error::{AppError, AppResult};
use service::r#match::MatchService;
use service::{generate_match_pdf, generate_test_pdf};
use tauri::State;
use tauri_plugin_shell::ShellExt;
use tauri_plugin_shell::process::Command;

fn ensure_windows() -> AppResult<()> {
    if cfg!(windows) {
        Ok(())
    } else {
        Err(AppError::Print(
            "Direkt drucken geht nur unter Windows".into(),
        ))
    }
}

/// Runs a program directly, without a shell in between, so names with spaces or quotes stay whole.
async fn run(command: Command) -> AppResult<String> {
    let output = command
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

/// The names of the printers Windows knows.
#[tauri::command]
pub async fn get_printers(state: State<'_, AppState>) -> AppResult<Vec<String>> {
    ensure_windows()?;
    let command = state.app.shell().command("powershell").args([
        "-NoProfile",
        "-Command",
        "Get-Printer | ForEach-Object Name",
    ]);
    let names = run(command).await?;
    Ok(names
        .lines()
        .map(str::trim)
        .filter(|name| !name.is_empty())
        .map(String::from)
        .collect())
}

async fn print_pdf(state: &AppState, path: &str, printer: &str, paper: &str) -> AppResult<()> {
    let target = if printer.is_empty() {
        vec!["-print-to-default".to_string()]
    } else {
        vec!["-print-to".to_string(), printer.to_string()]
    };
    let settings = format!("1-1,paper={paper},simplex,noscale,portrait,1x");
    let command = state
        .app
        .shell()
        .command(crate::print::sumatra()?)
        .args(target)
        .args(["-print-settings", &settings, "-silent", path]);
    let result = run(command).await;
    let _ = std::fs::remove_file(path);
    result.map(|_| ())
}

/// Prints the match's score sheet on A5 without a dialog. In the network mode on the host.
#[tauri::command]
pub async fn print_match_sheet(
    state: State<'_, AppState>,
    id: i32,
    printer: String,
) -> AppResult<()> {
    ensure_windows()?;
    let details = MatchService::get_match_by_id(&state.db, id).await?;
    let path = generate_match_pdf(details).map_err(|err| AppError::Print(err.to_string()))?;
    print_pdf(&state, &path, &printer, "A5").await
}

#[tauri::command]
pub async fn print_test_sheet(state: State<'_, AppState>, printer: String) -> AppResult<()> {
    ensure_windows()?;
    let path = generate_test_pdf().map_err(|err| AppError::Print(err.to_string()))?;
    print_pdf(&state, &path, &printer, "A4").await
}
