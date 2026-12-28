use crate::app_state::{AppState, Changed};
use crate::error::{AppError, AppResult};
use serde::Serialize;
use std::io::ErrorKind;
use std::sync::Mutex;
use std::sync::atomic::{AtomicBool, Ordering};
use std::time::Duration;
use tauri::{AppHandle, State};
use tauri_plugin_updater::{Error, Update, UpdaterExt};
use tauri_specta::Event;
use tokio::sync::Notify;

// Always about this computer, also in the network mode.

/// Downloading and installing are two steps: a slow download must not end the app in the middle of a tournament.
#[derive(Default)]
pub struct Updates {
    /// What the user was shown, and so what gets downloaded.
    found: Mutex<Option<Update>>,
    progress: Mutex<Option<u8>>,
    package: Mutex<Option<(Update, Vec<u8>)>>,
    cancel: Notify,
    installing: AtomicBool,
}

impl Updates {
    /// Closing the app now could leave half of it behind.
    pub fn installing(&self) -> bool {
        self.installing.load(Ordering::Relaxed)
    }
}

#[derive(Serialize, specta::Type)]
pub struct AvailableUpdate {
    version: String,
    /// The version's part of NEUIGKEITEN.md.
    news: String,
}

#[derive(Serialize, specta::Type)]
pub struct UpdateDownload {
    /// Percent of a download that is running.
    progress: Option<u8>,
    /// The version that is downloaded and can be installed.
    ready: Option<String>,
    installing: bool,
}

#[derive(Serialize, Clone, specta::Type, Event)]
pub struct UpdateProgress(u8);

/// A newer version than this one, if there is one.
#[tauri::command]
pub async fn check_update(
    app: AppHandle,
    updates: State<'_, Updates>,
) -> AppResult<Option<AvailableUpdate>> {
    let found = find(&app).await?;
    updates.found.lock().unwrap().clone_from(&found);
    Ok(found.map(|update| AvailableUpdate {
        version: update.version,
        news: update.body.unwrap_or_default(),
    }))
}

#[tauri::command]
pub fn get_update_download(updates: State<'_, Updates>) -> UpdateDownload {
    UpdateDownload {
        progress: *updates.progress.lock().unwrap(),
        ready: updates
            .package
            .lock()
            .unwrap()
            .as_ref()
            .map(|(update, _)| update.version.clone()),
        installing: updates.installing(),
    }
}

/// Downloads the version `check_update` found and checks that it is genuine. Ends early if the user cancels it.
#[tauri::command]
pub async fn download_update(app: AppHandle, updates: State<'_, Updates>) -> AppResult<()> {
    {
        let mut progress = updates.progress.lock().unwrap();
        if progress.is_some() {
            return Err(AppError::Invalid("Das Update wird schon geladen".into()));
        }
        *progress = Some(0);
    }
    let result = tokio::select! {
        result = download(&app, &updates) => result,
        () = updates.cancel.notified() => Ok(()),
    };
    *updates.progress.lock().unwrap() = None;
    let _ = Changed.emit(&app);
    result
}

async fn download(app: &AppHandle, updates: &Updates) -> AppResult<()> {
    let update = updates
        .found
        .lock()
        .unwrap()
        .clone()
        .ok_or_else(|| AppError::Invalid("Suche zuerst nach Updates".into()))?;
    let mut received = 0;
    let bytes = update
        .download(
            |chunk, total| {
                received += chunk as u64;
                let Some(total) = total.filter(|total| *total > 0) else {
                    return;
                };
                let percent = (received * 100 / total).min(100) as u8;
                if updates.progress.lock().unwrap().replace(percent) != Some(percent) {
                    let _ = UpdateProgress(percent).emit(app);
                }
            },
            || {},
        )
        .await?;
    *updates.package.lock().unwrap() = Some((update, bytes));
    Ok(())
}

#[tauri::command]
pub fn cancel_update(updates: State<'_, Updates>) {
    updates.cancel.notify_waiters();
}

/// Backs up the tournament, installs what was downloaded and starts it. Returns only if that failed, and on Windows not even
/// then if the user refuses the .msi: the app has already ended when Windows asks.
#[tauri::command]
pub async fn install_update(
    app: AppHandle,
    state: State<'_, AppState>,
    updates: State<'_, Updates>,
) -> AppResult<()> {
    if updates.installing.swap(true, Ordering::Relaxed) {
        return Err(AppError::Invalid(
            "Das Update wird schon installiert".into(),
        ));
    }
    let result = install(&app, &state, &updates).await;
    updates.installing.store(false, Ordering::Relaxed);
    let _ = Changed.emit(&app);
    result
}

async fn install(app: &AppHandle, state: &AppState, updates: &Updates) -> AppResult<()> {
    let (update, bytes) = updates
        .package
        .lock()
        .unwrap()
        .clone()
        .ok_or_else(|| AppError::Invalid("Das Update ist noch nicht geladen".into()))?;
    let backups = crate::backup::before_update(state).await?;
    crate::backup::prune(&backups);

    // The app may not end while a change to the tournament is only half done. On Windows, installing ends it.
    // Elsewhere it may first wait for a password, which must not hold up the tournament.
    let early = if cfg!(windows) {
        Some(state.tournament_lock.lock().await)
    } else {
        None
    };
    tauri::async_runtime::spawn_blocking(move || update.install(bytes))
        .await
        .map_err(|err| AppError::Invalid(err.to_string()))??;
    let _change = match early {
        Some(change) => change,
        None => state.tournament_lock.lock().await,
    };
    crate::network::free_port(app).await;
    app.restart()
}

async fn find(app: &AppHandle) -> AppResult<Option<Update>> {
    let updater = app
        .updater_builder()
        .timeout(Duration::from_secs(20))
        // The time limit above is for the check only; this one ends a download that stands still.
        .configure_client(|client| client.read_timeout(Duration::from_secs(30)))
        // By default it hides every window on Windows, and they stay hidden if the installer cannot start.
        .on_before_exit(|| {});
    // A development build has nothing to update to, except in e2e/specs/update.ts.
    #[cfg(debug_assertions)]
    let updater = match std::env::var("TURNIER_TT_UPDATE_URL") {
        Ok(url) => updater.endpoints(vec![url.parse().map_err(Error::from)?])?,
        Err(_) => return Ok(None),
    };
    Ok(updater.build()?.check().await?)
}

impl From<Error> for AppError {
    fn from(err: Error) -> Self {
        Self::Invalid(match err {
            Error::Reqwest(_) | Error::Network(_) | Error::ReleaseNotFound => {
                "Die Updates sind gerade nicht erreichbar. Ist dieser Rechner im Internet?".into()
            }
            // Every failure of dpkg or rpm, a cancelled password too.
            Error::AuthenticationFailed | Error::PackageInstallFailed => {
                "Das Update wurde nicht installiert. Vielleicht fehlt das Passwort eines Administrators, oder es läuft gerade eine andere Installation."
                    .into()
            }
            Error::TempDirNotOnSameMountPoint => no_access(),
            Error::Io(err)
                if matches!(
                    err.kind(),
                    ErrorKind::PermissionDenied | ErrorKind::ReadOnlyFilesystem
                ) =>
            {
                no_access()
            }
            Error::Minisign(_)
            | Error::Base64(_)
            | Error::SignatureUtf8(_)
            | Error::SignedVersionMismatch { .. }
            | Error::MissingSignedVersion => {
                "Das Update ist beschädigt oder nicht echt und wurde nicht installiert".into()
            }
            Error::TargetNotFound(_) | Error::TargetsNotFound(_) => {
                "Für dieses System gibt es die neue Version nicht als Update".into()
            }
            other => format!("Das Update hat nicht geklappt: {other}"),
        })
    }
}

fn no_access() -> String {
    if cfg!(target_os = "macos") {
        "Das Update wurde nicht installiert. Turnier-TT muss im Ordner „Programme“ liegen, und vielleicht braucht es das Passwort eines Administrators."
    } else {
        "Das Update wurde nicht installiert. In dem Ordner, in dem Turnier-TT liegt, fehlen dafür die Rechte."
    }
    .into()
}
