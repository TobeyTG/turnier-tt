use crate::error::{AppError, AppResult};
use tauri::Manager as _;

#[tauri::command]
pub async fn create_window(
    app: tauri::AppHandle,
    url: String,
    label: String,
    title: String,
) -> AppResult<()> {
    if let Some(window) = app.get_webview_window(&label) {
        let _ = window.set_focus();
        return Ok(());
    }
    let url = url
        .parse()
        .map_err(|_| AppError::NotFound(format!("Invalid window url: {url}")))?;
    tauri::WebviewWindowBuilder::new(&app, &label, tauri::WebviewUrl::App(url))
        .title(&title)
        .build()
        .map_err(|err| AppError::NotFound(err.to_string()))?;
    Ok(())
}
