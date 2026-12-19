use crate::error::{AppError, AppResult};

#[tauri::command]
pub async fn create_window(
    app: tauri::AppHandle,
    url: String,
    label: String,
    title: String,
) -> AppResult<()> {
    let url = url
        .parse()
        .map_err(|_| AppError::NotFound(format!("Invalid window url: {url}")))?;
    tauri::WebviewWindowBuilder::new(&app, &label, tauri::WebviewUrl::App(url))
        .title(&title)
        .build()
        .map_err(|err| AppError::NotFound(err.to_string()))?;
    Ok(())
}
