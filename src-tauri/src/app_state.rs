use sea_orm::DatabaseConnection;
use std::sync::{Arc, atomic::AtomicBool};

#[derive(Clone)]
pub struct AppState {
    pub db: Arc<DatabaseConnection>,
    pub sync_running: Arc<AtomicBool>,
}
