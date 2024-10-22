#[tauri::command]
pub async fn create_window(app: tauri::AppHandle, url: String, label: String, title: String) {
    tauri::WebviewWindowBuilder::new(
        &app,
        &label,
        tauri::WebviewUrl::External(url.parse().unwrap()),
    )
    .title(&title)
    .build()
    .unwrap();
}
