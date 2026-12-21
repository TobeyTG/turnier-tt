use sea_orm::DatabaseConnection;
use serde::Serialize;
use std::sync::{Arc, atomic::AtomicBool};
use tauri::AppHandle;
use tauri_specta::Event;
use tokio::sync::watch;

#[derive(Serialize, Clone, specta::Type, Event)]
pub struct Changed;

#[derive(Clone)]
pub struct AppState {
    pub db: Arc<DatabaseConnection>,
    pub sync_running: Arc<AtomicBool>,
    pub app: AppHandle,
    pub changes: Arc<watch::Sender<u64>>,
}

impl AppState {
    pub fn changed(&self) {
        self.changes.send_modify(|n| *n += 1);
        let _ = Changed.emit(&self.app);
    }
}
