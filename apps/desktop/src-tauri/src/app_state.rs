use sea_orm::DatabaseConnection;
use serde::Serialize;
use std::sync::{Arc, Mutex as StdMutex, atomic::AtomicBool};
use tauri::AppHandle;
use tauri_specta::Event;
use tokio::sync::{Mutex, watch};

#[derive(Serialize, Clone, specta::Type, Event)]
pub struct Changed;

/// Why nothing reaches Turnier-TT Live at the moment.
#[derive(Serialize, Clone, PartialEq, specta::Type)]
pub struct LiveProblem {
    pub message: String,
    /// RFC 3339
    pub since: String,
}

#[derive(Clone)]
pub struct AppState {
    pub db: Arc<DatabaseConnection>,
    pub sync_running: Arc<AtomicBool>,
    /// Held by the sync worker for each batch, and by whatever replaces the event log meanwhile.
    pub sync_lock: Arc<Mutex<()>>,
    /// Held while the tournament or its settings change. Taken before `sync_lock`.
    pub tournament_lock: Arc<Mutex<()>>,
    pub live_problem: Arc<StdMutex<Option<LiveProblem>>>,
    pub app: AppHandle,
    pub changes: Arc<watch::Sender<u64>>,
}

impl AppState {
    /// `None` once changes get through again.
    pub fn set_live_problem(&self, message: Option<&str>) {
        {
            let mut problem = self.live_problem.lock().unwrap();
            if problem.as_ref().map(|p| p.message.as_str()) == message {
                return;
            }
            let since = problem.take().map(|p| p.since);
            *problem = message.map(|message| LiveProblem {
                message: message.into(),
                since: since.unwrap_or_else(|| chrono::Local::now().to_rfc3339()),
            });
        }
        self.changed();
    }

    pub fn changed(&self) {
        self.changes.send_modify(|n| *n += 1);
        let _ = Changed.emit(&self.app);
    }
}
