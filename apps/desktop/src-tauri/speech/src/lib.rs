//! An optional German voice for announcements: [Piper](https://github.com/OHF-Voice/piper1-gpl), downloaded
//! on request into a folder of its own and started as a separate program. See docs/decisions/0011.

mod download;
mod sources;

use download::{Download, client, fetch, hex};
use serde::Serialize;
use sha2::{Digest, Sha256};
use std::path::PathBuf;
use std::process::{Output, Stdio};
use std::sync::{Arc, LazyLock, Mutex};
use std::time::Duration;
use tokio::io::AsyncWriteExt;
use tokio::process::Command;
use tokio::sync::{RwLock, RwLockWriteGuard, watch};

#[derive(Debug, thiserror::Error)]
pub enum SpeechError {
    #[error("Für diesen Rechner gibt es die Stimme nicht.")]
    Unsupported,
    #[error("Die Stimme ist nicht installiert.")]
    NotInstalled,
    #[error("Die Stimme wird gerade benutzt oder eingerichtet. Versuche es gleich noch einmal.")]
    Busy,
    #[error("Der Download ist fehlgeschlagen. Prüfe die Internetverbindung. ({0})")]
    Download(#[from] reqwest::Error),
    #[error(
        "Der Download ist abgebrochen. Prüfe die Internetverbindung und versuche es noch einmal."
    )]
    Offline,
    #[error("Die Einrichtung wurde abgebrochen.")]
    Stopped,
    #[error(
        "Die Stimme hat zu lange gebraucht. Versuche es noch einmal, wenn der Rechner weniger zu tun hat."
    )]
    TooSlow,
    #[error("Die Festplatte ist voll. Die Stimme braucht bis zu 400 MB.")]
    DiskFull,
    #[error("Die heruntergeladene Datei ist nicht die erwartete und wurde verworfen.")]
    Checksum,
    #[error("Die Stimme ließ sich nicht speichern oder starten: {0}")]
    Io(#[from] std::io::Error),
    #[error("Die Stimme ließ sich nicht einrichten: {0}")]
    Setup(String),
    #[error("Die Stimme konnte nicht sprechen: {0}")]
    Speak(String),
}

#[derive(Serialize, Clone, Copy, PartialEq, Debug, specta::Type)]
#[serde(tag = "step")]
pub enum Progress {
    Downloading {
        percent: u8,
    },
    /// pip loads Piper and its packages and does not say how far it is.
    SettingUp,
}

const PAUSE_BETWEEN_LINES: &str = "0.3";
const LONGEST_CALL: Duration = Duration::from_secs(20);
const LONGEST_FIRST_CALL: Duration = Duration::from_secs(120);
const LONGEST_SETUP: Duration = Duration::from_secs(30 * 60);

/// ONNX Runtime, which Piper computes with, reports its use to Microsoft unless told not to. Which switch counts
/// depends on the system, so both are set: this call and ORT_DISABLE_TELEMETRY.
const START_PIPER: &str = "import onnxruntime; onnxruntime.disable_telemetry_events(); \
     from piper_tts.__main__ import main; main()";

const MISSING_RUNTIME: &str = "Es fehlt „Microsoft Visual C++ Redistributable (x64)“. Installiere es von microsoft.com und versuche es noch einmal.";

/// ONNX Runtime needs macOS 14.
static SYSTEM_IS_RECENT: LazyLock<bool> = LazyLock::new(|| {
    if !cfg!(target_os = "macos") {
        return true;
    }
    let version = std::process::Command::new("/usr/bin/sw_vers")
        .arg("-productVersion")
        .output();
    version.is_ok_and(|output| major(&String::from_utf8_lossy(&output.stdout)) >= 14)
});

fn major(version: &str) -> u32 {
    let major = version.trim().split('.').next();
    major.and_then(|major| major.parse().ok()).unwrap_or(0)
}

pub struct Speech {
    dir: PathBuf,
    /// Read while speaking, written while the files change.
    lock: RwLock<()>,
    /// Of the installation that is running.
    progress: Mutex<Option<Progress>>,
    stopped: watch::Sender<bool>,
    /// Held by the thread that unpacks: it cannot be cancelled, and nothing may be deleted while it writes.
    unpacking: Arc<tokio::sync::Mutex<()>>,
}

/// While it lives, nobody else changes the files of the voice.
struct Changing<'a> {
    _guard: RwLockWriteGuard<'a, ()>,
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
            // Piper runs in this folder, where a relative path would lead somewhere else.
            dir: std::path::absolute(&dir).unwrap_or(dir),
            lock: RwLock::new(()),
            progress: Mutex::new(None),
            stopped: watch::Sender::new(false),
            unpacking: Arc::default(),
        }
    }

    pub fn supported(&self) -> bool {
        python().is_some() && *SYSTEM_IS_RECENT
    }

    /// False for a voice of an older Turnier-TT with other files, too.
    pub fn installed(&self) -> bool {
        std::fs::read_to_string(self.marker()).is_ok_and(|version| version == self::version())
    }

    pub fn progress(&self) -> Option<Progress> {
        *self.progress.lock().unwrap()
    }

    pub async fn install(&self, report: impl Fn(Progress)) -> Result<(), SpeechError> {
        let _changing = self.start_changing()?;
        let python = python()
            .filter(|_| self.supported())
            .ok_or(SpeechError::Unsupported)?;
        let progress = |progress| {
            *self.progress.lock().unwrap() = Some(progress);
            report(progress);
        };
        let result = self
            .until_stopped(self.download_and_set_up(python, progress))
            .await;
        if result.is_err() {
            let _ = self.clear().await;
        }
        *self.progress.lock().unwrap() = None;
        result
    }

    /// The file keeps out a second Turnier-TT on this computer, which would delete what this one is setting up.
    fn start_changing(&self) -> Result<Changing<'_>, SpeechError> {
        let guard = self.lock.try_write().map_err(|_| SpeechError::Busy)?;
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

    /// Dropping the work also ends the program it runs.
    async fn until_stopped<T>(
        &self,
        work: impl Future<Output = Result<T, SpeechError>>,
    ) -> Result<T, SpeechError> {
        let mut stopped = self.stopped.subscribe();
        tokio::select! {
            result = work => result,
            _ = stopped.wait_for(|stopped| *stopped) => Err(SpeechError::Stopped),
        }
    }

    /// Deletes what cannot speak: an installation cut short by a crash, or a voice of an older Turnier-TT.
    pub async fn tidy(&self) {
        if let Ok(_changing) = self.start_changing()
            && !self.installed()
        {
            let _ = self.clear().await;
        }
    }

    /// Ends whatever runs before the app exits, which would leave pip or Piper working on its own.
    pub fn stop(&self) {
        self.stopped.send_replace(true);
        for _ in 0..60 {
            if self.lock.try_write().is_ok() {
                return;
            }
            std::thread::sleep(Duration::from_millis(50));
        }
    }

    async fn download_and_set_up(
        &self,
        python: Download,
        progress: impl Fn(Progress),
    ) -> Result<(), SpeechError> {
        progress(Progress::Downloading { percent: 0 });
        self.clear().await?;
        tokio::fs::create_dir_all(&self.dir).await?;

        let client = client()?;
        let archive = self.dir.join("python.tar.gz");
        let files = [
            (python, archive.clone()),
            (
                sources::MODEL_CONFIG,
                self.model().with_extension("onnx.json"),
            ),
            (sources::MODEL, self.model()),
        ];
        let total: u64 = files.iter().map(|(file, _)| file.size).sum();
        let (mut received, mut shown) = (0, 0);
        for (file, to) in files {
            fetch(&client, file.url, file, &to, |bytes| {
                received += bytes;
                let percent = (received * 100 / total) as u8;
                if percent != shown {
                    shown = percent;
                    progress(Progress::Downloading { percent });
                }
            })
            .await?;
        }

        progress(Progress::SettingUp);
        self.unpack(archive.clone()).await?;
        tokio::fs::remove_file(archive).await?;
        self.install_packages().await?;
        // A missing system library or a virus scanner only shows when Piper really runs.
        self.synthesize(&["Tisch 1".into()], 1.0, LONGEST_FIRST_CALL)
            .await
            .map_err(|err| match err {
                SpeechError::Speak(reason) if reason.contains("DLL load failed") => {
                    SpeechError::Setup(MISSING_RUNTIME.into())
                }
                other => other,
            })?;
        // Last, so that an interrupted installation does not count as one.
        tokio::fs::write(self.marker(), version()).await?;
        Ok(())
    }

    async fn install_packages(&self) -> Result<(), SpeechError> {
        let requirements = self.dir.join("requirements.txt");
        tokio::fs::write(&requirements, sources::REQUIREMENTS).await?;
        let mut pip = self.python();
        // `--isolated` still reads the settings an administrator made for the whole computer.
        pip.env(
            "PIP_CONFIG_FILE",
            if cfg!(windows) { "nul" } else { "/dev/null" },
        );
        pip.args(["-m", "pip", "--isolated", "--disable-pip-version-check"])
            .args([
                "install",
                "--no-cache-dir",
                "--no-deps",
                "--only-binary=:all:",
            ])
            .args([
                "--index-url",
                "https://pypi.org/simple",
                "--require-hashes",
                "-r",
            ])
            .arg(requirements);
        let output = run(pip, "", LONGEST_SETUP).await?;
        if !output.status.success() {
            // pip ends with "No matching distribution found" when it cannot reach PyPI.
            let errors = String::from_utf8_lossy(&output.stderr);
            return Err(if errors.contains("after connection broken by") {
                SpeechError::Offline
            } else if errors.contains("[Errno 28]") {
                SpeechError::DiskFull
            } else {
                SpeechError::Setup(last_line(&output.stderr))
            });
        }
        Ok(())
    }

    pub async fn remove(&self) -> Result<(), SpeechError> {
        let _changing = self.start_changing()?;
        self.clear().await?;
        Ok(())
    }

    async fn unpack(&self, archive: PathBuf) -> Result<(), SpeechError> {
        let unpacking = self.unpacking.clone().lock_owned().await;
        let (to, stopped) = (self.dir.clone(), self.stopped.subscribe());
        tokio::task::spawn_blocking(move || {
            let _unpacking = unpacking;
            let file = std::io::BufReader::new(std::fs::File::open(archive)?);
            let mut archive = tar::Archive::new(flate2::read::GzDecoder::new(file));
            // On Windows this form of the path has no length limit.
            let to = std::fs::canonicalize(to)?;
            for entry in archive.entries()? {
                if *stopped.borrow() {
                    return Err(SpeechError::Stopped);
                }
                entry?.unpack_in(&to)?;
            }
            Ok(())
        })
        .await
        .map_err(|err| SpeechError::Setup(err.to_string()))?
    }

    async fn clear(&self) -> std::io::Result<()> {
        let _idle = self.unpacking.lock().await;
        // First, so that a deletion that stops halfway does not leave a voice that counts as installed.
        ignore_missing(tokio::fs::remove_file(self.marker()).await)?;
        // Windows keeps the files of a program locked for a moment after it was ended.
        for _ in 0..10 {
            if ignore_missing(tokio::fs::remove_dir_all(&self.dir).await).is_ok() {
                return Ok(());
            }
            tokio::time::sleep(Duration::from_millis(100)).await;
        }
        ignore_missing(tokio::fs::remove_dir_all(&self.dir).await)
    }

    /// Reads the lines out with a pause in between and returns a WAV file. `rate` 1 is the normal speed.
    pub async fn speak(&self, lines: &[String], rate: f32) -> Result<Vec<u8>, SpeechError> {
        let _speaking = self.lock.try_read().map_err(|_| SpeechError::Busy)?;
        if !self.installed() {
            return Err(SpeechError::NotInstalled);
        }
        self.until_stopped(self.synthesize(lines, rate, LONGEST_CALL))
            .await
    }

    async fn synthesize(
        &self,
        lines: &[String],
        rate: f32,
        limit: Duration,
    ) -> Result<Vec<u8>, SpeechError> {
        let mut piper = self.python();
        piper
            .args(["-c", START_PIPER, "--output-file", "-", "--model"])
            .arg(self.model())
            .args(["--sentence-silence", PAUSE_BETWEEN_LINES])
            .args(["--length-scale", &(1.0 / rate.clamp(0.5, 2.0)).to_string()]);
        let output = run(piper, &lines.join("\n"), limit).await?;
        if !output.status.success() {
            return Err(SpeechError::Speak(last_line(&output.stderr)));
        }
        Ok(output.stdout)
    }

    fn marker(&self) -> PathBuf {
        self.dir.join("installed")
    }

    fn model(&self) -> PathBuf {
        self.dir.join("thorsten.onnx")
    }

    /// Isolated (`-I`) from a Python on this computer and its settings.
    fn python(&self) -> Command {
        let python = if cfg!(windows) {
            "python/python.exe"
        } else {
            "python/bin/python3"
        };
        let mut command = Command::new(self.dir.join(python));
        command
            .args(["-I", "-X", "utf8"])
            .env("ORT_DISABLE_TELEMETRY", "1")
            .current_dir(&self.dir);
        #[cfg(windows)]
        command.creation_flags(0x0800_0000); // CREATE_NO_WINDOW
        command
    }
}

fn python() -> Option<Download> {
    sources::python(std::env::consts::OS, std::env::consts::ARCH)
}

/// Changes with every file the voice is made of.
fn version() -> String {
    let python = python().map_or("", |file| file.sha256);
    let files = [
        python,
        sources::MODEL.sha256,
        sources::MODEL_CONFIG.sha256,
        sources::REQUIREMENTS,
    ];
    hex(&Sha256::digest(files.concat()))
}

fn ignore_missing(result: std::io::Result<()>) -> std::io::Result<()> {
    match result {
        Err(err) if err.kind() == std::io::ErrorKind::NotFound => Ok(()),
        other => other,
    }
}

async fn run(mut command: Command, input: &str, limit: Duration) -> Result<Output, SpeechError> {
    let mut child = command
        .stdin(Stdio::piped())
        .stdout(Stdio::piped())
        .stderr(Stdio::piped())
        .kill_on_drop(true)
        .spawn()?;
    let mut stdin = child.stdin.take().expect("stdin is piped");
    let work = async {
        // A program that ends early closes its input; its exit code and output say why.
        let _ = stdin.write_all(input.as_bytes()).await;
        drop(stdin);
        child.wait_with_output().await
    };
    let output = tokio::time::timeout(limit, work).await;
    Ok(output.map_err(|_| SpeechError::TooSlow)??)
}

fn last_line(output: &[u8]) -> String {
    let output = String::from_utf8_lossy(output);
    let last = output.lines().rfind(|line| !line.trim().is_empty());
    last.unwrap_or("unbekannter Fehler").trim().to_string()
}

#[cfg(test)]
mod tests {
    use super::*;

    fn speech(name: &str) -> Arc<Speech> {
        let name = format!("turnier-tt-{name}-{}", std::process::id());
        let speech = Speech::new(std::env::temp_dir().join(name));
        std::fs::create_dir_all(&speech.dir).unwrap();
        Arc::new(speech)
    }

    #[tokio::test]
    async fn stopping_while_unpacking_leaves_nothing() {
        let speech = speech("unpacking");
        let archive = speech.dir.join("python.tar.gz");
        let gzip = flate2::write::GzEncoder::new(
            std::fs::File::create(&archive).unwrap(),
            flate2::Compression::fast(),
        );
        let mut tar = tar::Builder::new(gzip);
        for i in 0..50_000 {
            let mut header = tar::Header::new_gnu();
            header.set_size(3);
            header.set_mode(0o644);
            tar.append_data(&mut header, format!("python/{}/{i}", i % 100), &b"abc"[..])
                .unwrap();
        }
        tar.into_inner().unwrap().finish().unwrap();

        let running = speech.clone();
        let work =
            tokio::spawn(async move { running.until_stopped(running.unpack(archive)).await });
        while !speech.dir.join("python/50").exists() {
            tokio::time::sleep(Duration::from_millis(1)).await;
        }
        speech.stopped.send_replace(true);
        assert!(matches!(work.await.unwrap(), Err(SpeechError::Stopped)));
        assert!(speech.dir.join("python").exists());
        speech.clear().await.unwrap();
        tokio::time::sleep(Duration::from_millis(100)).await;
        assert!(!speech.dir.exists());
    }

    #[cfg(unix)]
    #[tokio::test]
    async fn stopping_ends_the_running_program() {
        let speech = speech("program");
        let mut program = Command::new("sh");
        program
            .args(["-c", "sleep 1; touch survived"])
            .current_dir(&speech.dir);
        let work = speech.until_stopped(run(program, "", Duration::from_secs(10)));
        let stop = async {
            tokio::time::sleep(Duration::from_millis(200)).await;
            speech.stopped.send_replace(true);
        };
        let (result, ()) = tokio::join!(work, stop);
        assert!(matches!(result, Err(SpeechError::Stopped)));
        tokio::time::sleep(Duration::from_millis(1200)).await;
        assert!(!speech.dir.join("survived").exists());
        speech.clear().await.unwrap();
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
    async fn a_second_turnier_tt_leaves_a_running_setup_alone() {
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

    #[test]
    fn reads_the_major_version_of_macos() {
        assert_eq!(major("14.6.1\n"), 14);
        assert_eq!(major("26\n"), 26);
        assert_eq!(major(""), 0);
    }
}
