use crate::app_state::Changed;
use crate::error::AppResult;
use serde::Serialize;
use speech::{Progress, Speech, SpeechError};
use tauri::{AppHandle, State};
use tauri_specta::Event;

// Always about this computer, also in the network mode: its loudspeaker, its files.

#[derive(Serialize, specta::Type)]
pub struct DownloadedVoice {
    supported: bool,
    installed: bool,
}

#[derive(Serialize, Clone, specta::Type, Event)]
#[serde(tag = "step")]
pub enum VoiceProgress {
    Downloading {
        percent: u8,
    },
    SettingUp,
    /// Installed or failed.
    Ended,
}

#[tauri::command]
pub fn get_downloaded_voice(speech: State<'_, Speech>) -> DownloadedVoice {
    DownloadedVoice {
        supported: speech.supported(),
        installed: speech.installed(),
    }
}

#[tauri::command]
pub async fn install_voice(app: AppHandle, speech: State<'_, Speech>) -> AppResult<()> {
    let report = |progress| {
        let progress = match progress {
            Progress::Downloading { percent } => VoiceProgress::Downloading { percent },
            Progress::SettingUp => VoiceProgress::SettingUp,
        };
        let _ = progress.emit(&app);
    };
    let result = speech.install(report).await;
    // A second click must not hide the progress of the installation that is still running.
    if !matches!(result, Err(SpeechError::Busy)) {
        let _ = VoiceProgress::Ended.emit(&app);
        let _ = Changed.emit(&app);
    }
    Ok(result?)
}

#[tauri::command]
pub async fn remove_voice(app: AppHandle, speech: State<'_, Speech>) -> AppResult<()> {
    speech.remove().await?;
    let _ = Changed.emit(&app);
    Ok(())
}

/// A WAV file with the lines read out.
#[tauri::command]
pub async fn speak(speech: State<'_, Speech>, lines: Vec<String>, rate: f32) -> AppResult<Vec<u8>> {
    Ok(speech.speak(&lines, rate).await?)
}
