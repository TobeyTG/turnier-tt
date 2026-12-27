//! An optional German voice for announcements: [Supertonic 3](https://huggingface.co/supertone-oss-archive/supertonic-3),
//! downloaded on request into a folder of its own and run on this computer. See docs/decisions/0011.

mod download;
mod sources;
mod synthesis;

use download::{client, fetch, hex};
use sha2::{Digest, Sha256};
use std::path::PathBuf;
use std::sync::Mutex as StdMutex;
use std::time::Duration;
use tokio::sync::{Mutex, MutexGuard, Notify};

#[derive(Debug, thiserror::Error)]
pub enum SpeechError {
    #[error("Die Stimme ist nicht installiert.")]
    NotInstalled,
    #[error("Die Stimme wird gerade benutzt oder eingerichtet. Versuche es gleich noch einmal.")]
    Busy,
    #[error("Der Download ist fehlgeschlagen. Prüfe die Internetverbindung. ({0})")]
    Offline(String),
    #[error(
        "Die Stimme lässt sich dort gerade nicht herunterladen (Fehler {0}). Versuche es später noch einmal oder aktualisiere Turnier-TT."
    )]
    Gone(u16),
    #[error(
        "Die Dateien der Stimme sind beschädigt. Entferne die Stimme in den Einstellungen und lade sie neu herunter."
    )]
    Damaged,
    #[error("Der Download wurde abgebrochen.")]
    Cancelled,
    #[error("Die heruntergeladene Datei ist nicht die erwartete und wurde verworfen.")]
    Checksum,
    #[error("Die Festplatte ist voll. Die Stimme braucht rund 400 MB.")]
    DiskFull,
    #[error("Auf die Dateien der Stimme lässt sich nicht zugreifen: {0}")]
    Io(std::io::Error),
    #[error("Die Stimme konnte nicht sprechen: {0}")]
    Speak(String),
}

impl From<reqwest::Error> for SpeechError {
    fn from(err: reqwest::Error) -> Self {
        if let Some(status) = err.status() {
            return Self::Gone(status.as_u16());
        }
        // The innermost cause says what went wrong, e.g. "Connection refused".
        let err = err.without_url();
        let mut cause: &dyn std::error::Error = &err;
        while let Some(source) = cause.source() {
            cause = source;
        }
        Self::Offline(cause.to_string())
    }
}

impl From<std::io::Error> for SpeechError {
    fn from(err: std::io::Error) -> Self {
        match err.kind() {
            std::io::ErrorKind::StorageFull => Self::DiskFull,
            _ => Self::Io(err),
        }
    }
}

pub struct Speech {
    dir: PathBuf,
    /// Held while speaking, too: two calls at once would take twice the memory.
    lock: Mutex<()>,
    /// Percent of the download that is running.
    progress: StdMutex<Option<u8>>,
    cancel: Notify,
}

/// While it lives, nobody else changes the files of the voice.
struct Changing<'a> {
    _guard: MutexGuard<'a, ()>,
    file: std::fs::File,
}

impl Drop for Changing<'_> {
    fn drop(&mut self) {
        // Closing the file is not enough: a program that is just being started holds a copy of it for a moment.
        let _ = self.file.unlock();
    }
}

impl Speech {
    /// Everything lives in `dir`, which belongs to the voice alone.
    pub fn new(dir: PathBuf) -> Self {
        Self {
            dir,
            lock: Mutex::new(()),
            progress: StdMutex::new(None),
            cancel: Notify::new(),
        }
    }

    /// False for a voice of an older Turnier-TT with other files, too.
    pub fn installed(&self) -> bool {
        std::fs::read_to_string(self.marker()).is_ok_and(|version| version == self::version())
    }

    pub fn progress(&self) -> Option<u8> {
        *self.progress.lock().unwrap()
    }

    /// Reports how many percent are downloaded.
    pub async fn install(&self, report: impl Fn(u8)) -> Result<(), SpeechError> {
        let _changing = self.start_changing()?;
        let progress = |percent| {
            *self.progress.lock().unwrap() = Some(percent);
            report(percent);
        };
        let result = tokio::select! {
            result = self.download(progress) => result,
            () = self.cancel.notified() => Err(SpeechError::Cancelled),
        };
        if result.is_err() {
            let _ = self.clear().await;
        }
        *self.progress.lock().unwrap() = None;
        result
    }

    /// Ends an installation that is running.
    pub fn cancel(&self) {
        self.cancel.notify_waiters();
    }

    async fn download(&self, progress: impl Fn(u8)) -> Result<(), SpeechError> {
        progress(0);
        self.clear().await?;
        tokio::fs::create_dir_all(&self.dir).await?;

        let client = client()?;
        let total: u64 = sources::FILES.iter().map(|file| file.size).sum();
        let (mut received, mut shown) = (0, 0);
        for file in sources::FILES {
            fetch(
                &client,
                file.url,
                file,
                &self.dir.join(file.name),
                |bytes| {
                    received += bytes;
                    let percent = (received * 100 / total) as u8;
                    if percent != shown {
                        shown = percent;
                        progress(percent);
                    }
                },
            )
            .await?;
        }
        // Last, so that an interrupted download does not count as a voice.
        tokio::fs::write(self.marker(), version()).await?;
        Ok(())
    }

    pub async fn remove(&self) -> Result<(), SpeechError> {
        let _changing = self.start_changing()?;
        Ok(self.clear().await?)
    }

    /// Deletes what cannot speak: a download cut short by a crash, or a voice of an older Turnier-TT.
    pub async fn tidy(&self) {
        if let Ok(_changing) = self.start_changing()
            && !self.installed()
        {
            let _ = self.clear().await;
        }
    }

    /// The file keeps out a second Turnier-TT on this computer, which would delete what this one is downloading.
    fn start_changing(&self) -> Result<Changing<'_>, SpeechError> {
        let guard = self.lock.try_lock().map_err(|_| SpeechError::Busy)?;
        let path = self.dir.with_extension("lock");
        if let Some(parent) = path.parent() {
            std::fs::create_dir_all(parent)?;
        }
        let file = std::fs::File::create(path)?;
        file.try_lock().map_err(|err| match err {
            std::fs::TryLockError::WouldBlock => SpeechError::Busy,
            std::fs::TryLockError::Error(err) => err.into(),
        })?;
        Ok(Changing {
            _guard: guard,
            file,
        })
    }

    async fn clear(&self) -> std::io::Result<()> {
        // First, so that a deletion that stops halfway does not leave a voice that counts as installed.
        ignore_missing(tokio::fs::remove_file(self.marker()).await)?;
        // Windows keeps a file that was just written or scanned for viruses locked for a moment.
        for _ in 0..10 {
            if ignore_missing(tokio::fs::remove_dir_all(&self.dir).await).is_ok() {
                return Ok(());
            }
            tokio::time::sleep(Duration::from_millis(100)).await;
        }
        ignore_missing(tokio::fs::remove_dir_all(&self.dir).await)
    }

    /// Reads the phrases out with short pauses and returns a WAV file. `rate` 1 is the normal speed.
    pub async fn speak(&self, phrases: &[String], rate: f32) -> Result<Vec<u8>, SpeechError> {
        // Before the lock, which a download holds for minutes.
        if !self.installed() {
            return Err(SpeechError::NotInstalled);
        }
        let _speaking = self.lock.lock().await;
        let (dir, text) = (self.dir.clone(), phrases.join(", "));
        tokio::task::spawn_blocking(move || synthesis::synthesize(&dir, &text, rate))
            .await
            .map_err(|err| SpeechError::Speak(err.to_string()))?
    }

    fn marker(&self) -> PathBuf {
        self.dir.join("installed")
    }
}

/// Changes with every file the voice is made of.
fn version() -> String {
    hex(&Sha256::digest(
        sources::FILES.map(|file| file.sha256).concat(),
    ))
}

fn ignore_missing(result: std::io::Result<()>) -> std::io::Result<()> {
    match result {
        Err(err) if err.kind() == std::io::ErrorKind::NotFound => Ok(()),
        other => other,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn speech(name: &str) -> Speech {
        let name = format!("turnier-tt-{name}-{}", std::process::id());
        let speech = Speech::new(std::env::temp_dir().join(name));
        std::fs::create_dir_all(&speech.dir).unwrap();
        speech
    }

    #[tokio::test]
    async fn tidying_deletes_only_what_cannot_speak() {
        let speech = speech("tidy");
        std::fs::write(speech.marker(), version()).unwrap();
        speech.tidy().await;
        assert!(speech.installed());
        std::fs::write(speech.marker(), "an older version").unwrap();
        speech.tidy().await;
        assert!(!speech.dir.exists());
    }

    #[tokio::test]
    async fn a_second_turnier_tt_leaves_a_running_download_alone() {
        let speech = speech("second");
        let second = Speech::new(speech.dir.clone());
        let changing = speech.start_changing().unwrap();
        second.tidy().await;
        assert!(speech.dir.exists());
        assert!(matches!(second.remove().await, Err(SpeechError::Busy)));
        drop(changing);
        second.tidy().await;
        assert!(!speech.dir.exists());
    }
}
