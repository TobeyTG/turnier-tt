// Release builds on Windows open no console window.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod app_state;
mod backup;
mod commands;
mod discovery;
mod error;
mod network;
mod sync;
mod triggers;

use app_state::AppState;
use entity::tournament;
use migration::{Migrator, MigratorTrait};
use sea_orm::{Database, DatabaseConnection};
use service::TournamentService;
use std::fs::OpenOptions;
use std::sync::Arc;
use std::sync::atomic::AtomicBool;
use tauri::{App, Manager as _, RunEvent, WindowEvent};
use triggers::create_triggers;
use uuid::Uuid;

#[tokio::main]
async fn main() {
    #[cfg(debug_assertions)]
    commands::export_bindings();

    dotenvy::dotenv().ok();
    let specta = commands::builder();
    let mut builder = tauri::Builder::default();
    // A copy with its own data may run beside it.
    if std::env::var_os("TURNIER_TT_DATA_DIR").is_none() {
        // The first plugin, so that a second copy ends before it touches anything.
        builder = builder.plugin(tauri_plugin_single_instance::init(|app, _, _| {
            commands::window::focus_main_window(app)
        }));
    }
    let app = builder
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_fs::init())
        .plugin(tauri_plugin_updater::Builder::new().build())
        .plugin(
            // Its own handler would also catch Ctrl-clicks on the app's links, which it may not open.
            tauri_plugin_opener::Builder::new()
                .open_js_links_on_click(false)
                .build(),
        )
        .invoke_handler({
            let handler = specta.invoke_handler();
            move |invoke| network::forward(invoke, &handler)
        })
        .setup(move |app| {
            app.manage(commands::window::Reopening::default());
            Ok(specta.mount_events(app)?)
        })
        .build(tauri::generate_context!())
        .expect("Error building the app");
    let (db, sync_running) = setup_db(&app).await;
    let app_state = AppState {
        db: Arc::new(db),
        sync_running: Arc::new(AtomicBool::new(sync_running)),
        sync_lock: Default::default(),
        tournament_lock: Default::default(),
        live_problem: Default::default(),
        app: app.handle().clone(),
        changes: Arc::new(tokio::sync::watch::channel(0).0),
    };

    sync::spawn_sync_worker(&app_state);
    sync::spawn_report_worker(&app_state);
    backup::spawn_auto_backup(&app_state, backup::auto_dir(app.handle()));

    app.manage(app_state);
    app.manage(speech::Speech::new(voice_dir(app.handle())));
    app.manage(commands::update::Updates::default());
    network::init(app.handle());

    let handle = app.handle().clone();
    tokio::spawn(async move { handle.state::<speech::Speech>().tidy().await });

    app.run(|app, event| {
        // A click in the Dock starts no second copy.
        #[cfg(target_os = "macos")]
        if let RunEvent::Reopen { .. } = event {
            commands::window::focus_main_window(app);
        }
        if let RunEvent::WindowEvent {
            label,
            event: WindowEvent::CloseRequested { api, .. },
            ..
        } = event
            && label == "main"
            && app.state::<commands::update::Updates>().installing()
        {
            api.prevent_close();
        }
    });
}

/// Where the database lives. TURNIER_TT_DATA_DIR gives a second copy on the same computer its own,
/// e.g. to try the network mode.
pub fn data_dir(app: &tauri::AppHandle) -> std::path::PathBuf {
    std::env::var_os("TURNIER_TT_DATA_DIR")
        .map(Into::into)
        .unwrap_or_else(|| {
            app.path()
                .app_data_dir()
                .expect("Could not get app_data_dir")
        })
}

/// Not with the database: Windows copies that folder to the server in some club and school networks.
fn voice_dir(app: &tauri::AppHandle) -> std::path::PathBuf {
    let local = match std::env::var_os("TURNIER_TT_DATA_DIR") {
        Some(_) => None,
        None => app.path().app_local_data_dir().ok(),
    };
    local.unwrap_or_else(|| data_dir(app)).join("voice")
}

async fn setup_db(app: &App) -> (DatabaseConnection, bool) {
    let mut path = data_dir(app.handle());

    if let Err(err) = std::fs::create_dir_all(&path) {
        panic!("Error creating directory: {}", err);
    }

    path.push("db.sqlite");

    if let Err(err) = OpenOptions::new().create_new(true).write(true).open(&path) {
        if err.kind() != std::io::ErrorKind::AlreadyExists {
            panic!("Error creating database file: {}", err);
        }
    } else {
        println!("Database file created at: {:?}", path);
    }

    let db_url = format!("sqlite:{}", path.to_str().unwrap());
    let db = Database::connect(&db_url)
        .await
        .expect("Database connection failed");

    Migrator::up(&db, None)
        .await
        .expect("Failed to run migrations");

    let _ = create_triggers(&db).await;

    let tournament = TournamentService::get_tournament(&db).await.unwrap();
    if tournament.is_none() {
        TournamentService::create_or_update_tournament(
            &db,
            tournament::Model {
                id: 1,
                uuid: Some(Uuid::new_v4()),
                name: "".to_string(),
                sync_data: false,
                place: "".to_string(),
                print_on_shout: false,
                printer: "".to_string(),
                table_number: 10,
                sync_token: String::new(),
                live_url: String::new(),
                self_scoring: false,
                clicktt_file: None,
                live_secret: String::new(),
            },
        )
        .await
        .expect("Failed to create default tournament");
    }

    let sync_running = match TournamentService::get_tournament(&db).await {
        Ok(Some(tournament)) => tournament.sync_data,
        _ => false,
    };

    (db, sync_running)
}
