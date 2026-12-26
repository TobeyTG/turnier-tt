use crate::app_state::Changed;
use crate::error::AppResult;
use serde::Serialize;
use speech::{Progress, Speech};
use tauri::{AppHandle, State};
use tauri_specta::Event;

// Always about this computer, also in the network mode: its loudspeaker, its files.

#[derive(Serialize, specta::Type)]
pub struct DownloadedVoice {
    supported: bool,
    installed: bool,
    /// Of an installation that is running.
    progress: Option<Progress>,
}

#[derive(Serialize, Clone, specta::Type, Event)]
pub struct VoiceProgress(Progress);

#[tauri::command]
pub async fn get_downloaded_voice(speech: State<'_, Speech>) -> AppResult<DownloadedVoice> {
    Ok(DownloadedVoice {
        supported: speech.supported(),
        installed: speech.installed(),
        progress: speech.progress(),
    })
}

#[tauri::command]
pub async fn install_voice(app: AppHandle, speech: State<'_, Speech>) -> AppResult<()> {
    let result = speech
        .install(|progress| {
            let _ = VoiceProgress(progress).emit(&app);
        })
        .await;
    let _ = Changed.emit(&app);
    Ok(result?)
}

#[tauri::command]
pub async fn remove_voice(app: AppHandle, speech: State<'_, Speech>) -> AppResult<()> {
    let result = speech.remove().await;
    let _ = Changed.emit(&app);
    Ok(result?)
}

/// A WAV file with the lines read out.
#[tauri::command]
pub async fn speak(speech: State<'_, Speech>, lines: Vec<String>, rate: f32) -> AppResult<Vec<u8>> {
    Ok(speech.speak(&lines, rate).await?)
}
