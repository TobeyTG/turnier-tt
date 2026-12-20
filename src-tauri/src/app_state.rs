use sea_orm::DatabaseConnection;
use serde::Serialize;
use std::sync::{Arc, atomic::AtomicBool};
use tauri::AppHandle;
use tauri_specta::Event;

#[derive(Serialize, Clone, specta::Type, Event)]
pub struct Changed;

#[derive(Clone)]
pub struct AppState {
    pub db: Arc<DatabaseConnection>,
    pub sync_running: Arc<AtomicBool>,
    pub app: AppHandle,
}

impl AppState {
    pub fn changed(&self) {
        let _ = Changed.emit(&self.app);
    }
}
