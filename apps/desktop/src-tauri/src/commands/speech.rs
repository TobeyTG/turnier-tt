use crate::app_state::Changed;
use crate::error::AppResult;
use serde::Serialize;
use speech::{Speech, SpeechError};
use tauri::{AppHandle, State};
use tauri_specta::Event;

// Always about this computer, also in the network mode: its loudspeaker, its files.

#[derive(Serialize, specta::Type)]
pub struct DownloadedVoice {
    installed: bool,
    /// Percent of a download that is running.
    progress: Option<u8>,
}

#[derive(Serialize, Clone, specta::Type, Event)]
pub struct VoiceProgress(u8);

#[tauri::command]
pub async fn get_downloaded_voice(speech: State<'_, Speech>) -> AppResult<DownloadedVoice> {
    Ok(DownloadedVoice {
        installed: speech.installed(),
        progress: speech.progress(),
    })
}

/// False if the user cancelled it.
#[tauri::command]
pub async fn install_voice(app: AppHandle, speech: State<'_, Speech>) -> AppResult<bool> {
    let result = speech
        .install(|percent| {
            let _ = VoiceProgress(percent).emit(&app);
        })
        .await;
    let _ = Changed.emit(&app);
    match result {
        Err(SpeechError::Cancelled) => Ok(false),
        other => Ok(other.map(|()| true)?),
    }
}

/// Ends the download that is running.
#[tauri::command]
pub async fn cancel_voice(speech: State<'_, Speech>) -> AppResult<()> {
    speech.cancel();
    Ok(())
}

#[tauri::command]
pub async fn remove_voice(app: AppHandle, speech: State<'_, Speech>) -> AppResult<()> {
    let result = speech.remove().await;
    let _ = Changed.emit(&app);
    Ok(result?)
}

/// A WAV file with the phrases read out.
#[tauri::command]
pub async fn speak(
    speech: State<'_, Speech>,
    phrases: Vec<String>,
    rate: f32,
) -> AppResult<Vec<u8>> {
    Ok(speech.speak(&phrases, rate).await?)
}
