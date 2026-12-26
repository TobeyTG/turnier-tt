//! An optional German voice for announcements: [Piper](https://github.com/OHF-Voice/piper1-gpl), downloaded
//! on request into a folder of its own and started as a separate program. See docs/decisions/0011.

mod download;
mod sources;

use download::{Download, client, fetch, hex};
use sha2::{Digest, Sha256};
use std::path::{Path, PathBuf};
use std::process::{Output, Stdio};
use std::time::Duration;
use tokio::io::AsyncWriteExt;
use tokio::process::Command;
use tokio::sync::RwLock;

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
    #[error("Die heruntergeladene Datei ist nicht die erwartete und wurde verworfen.")]
    Checksum,
    #[error("Die Stimme ließ sich nicht speichern oder starten: {0}")]
    Io(#[from] std::io::Error),
    #[error("Die Stimme ließ sich nicht einrichten: {0}")]
    Setup(String),
    #[error("Die Stimme konnte nicht sprechen: {0}")]
    Speak(String),
}

pub enum Progress {
    Downloading {
        percent: u8,
    },
    /// pip loads Piper and its packages and does not say how far it is.
    SettingUp,
}

const PAUSE_BETWEEN_LINES: &str = "0.3";
const LONGEST_CALL: Duration = Duration::from_secs(20);
const LONGEST_SETUP: Duration = Duration::from_secs(30 * 60);

pub struct Speech {
    dir: PathBuf,
    /// Read while speaking, written while the files change.
    lock: RwLock<()>,
}

impl Speech {
    /// Everything lives in `dir`, which belongs to the voice alone.
    pub fn new(dir: PathBuf) -> Self {
        Self {
            dir,
            lock: RwLock::new(()),
        }
    }

    pub fn supported(&self) -> bool {
        python().is_some()
    }

    /// False for a voice of an older Turnier-TT with other files, too.
    pub fn installed(&self) -> bool {
        std::fs::read_to_string(self.marker()).is_ok_and(|version| version == self::version())
    }

    pub async fn install(&self, progress: impl Fn(Progress)) -> Result<(), SpeechError> {
        let _changing = self.lock.try_write().map_err(|_| SpeechError::Busy)?;
        let python = python().ok_or(SpeechError::Unsupported)?;
        let result = self.download_and_set_up(python, progress).await;
        if result.is_err() {
            let _ = clear(&self.dir).await;
        }
        result
    }

    async fn download_and_set_up(
        &self,
        python: Download,
        progress: impl Fn(Progress),
    ) -> Result<(), SpeechError> {
        clear(&self.dir).await?;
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
        let (mut received, mut shown) = (0, None);
        for (file, to) in files {
            fetch(&client, file.url, file, &to, |bytes| {
                received += bytes;
                let percent = (received * 100 / total) as u8;
                if shown.replace(percent) != Some(percent) {
                    progress(Progress::Downloading { percent });
                }
            })
            .await?;
        }

        progress(Progress::SettingUp);
        unpack(archive.clone(), self.dir.clone()).await?;
        tokio::fs::remove_file(archive).await?;
        self.install_packages().await?;
        // Last, so that an interrupted installation does not count as one.
        tokio::fs::write(self.marker(), version()).await?;
        Ok(())
    }

    async fn install_packages(&self) -> Result<(), SpeechError> {
        let requirements = self.dir.join("requirements.txt");
        tokio::fs::write(&requirements, sources::REQUIREMENTS).await?;
        let mut pip = self.python();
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
            return Err(SpeechError::Setup(last_line(&output.stderr)));
        }
        Ok(())
    }

    pub async fn remove(&self) -> Result<(), SpeechError> {
        let _changing = self.lock.try_write().map_err(|_| SpeechError::Busy)?;
        clear(&self.dir).await?;
        Ok(())
    }

    /// Reads the lines out with a pause in between and returns a WAV file. `rate` 1 is the normal speed.
    pub async fn speak(&self, lines: &[String], rate: f32) -> Result<Vec<u8>, SpeechError> {
        let _speaking = self.lock.try_read().map_err(|_| SpeechError::Busy)?;
        if !self.installed() {
            return Err(SpeechError::NotInstalled);
        }
        let mut piper = self.python();
        piper
            .args(["-m", "piper_tts", "--output-file", "-", "--model"])
            .arg(self.model())
            .args(["--sentence-silence", PAUSE_BETWEEN_LINES])
            .args(["--length-scale", &(1.0 / rate.clamp(0.5, 2.0)).to_string()]);
        let output = run(piper, &lines.join("\n"), LONGEST_CALL).await?;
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
        command.args(["-I", "-X", "utf8"]).current_dir(&self.dir);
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

async fn clear(dir: &Path) -> std::io::Result<()> {
    match tokio::fs::remove_dir_all(dir).await {
        Err(err) if err.kind() != std::io::ErrorKind::NotFound => Err(err),
        _ => Ok(()),
    }
}

async fn unpack(archive: PathBuf, to: PathBuf) -> Result<(), SpeechError> {
    tokio::task::spawn_blocking(move || {
        let file = std::io::BufReader::new(std::fs::File::open(archive)?);
        tar::Archive::new(flate2::read::GzDecoder::new(file)).unpack(to)
    })
    .await
    .map_err(|err| SpeechError::Setup(err.to_string()))??;
    Ok(())
}

async fn run(mut command: Command, input: &str, limit: Duration) -> std::io::Result<Output> {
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
    tokio::time::timeout(limit, work)
        .await
        .map_err(|_| std::io::Error::from(std::io::ErrorKind::TimedOut))?
}

fn last_line(output: &[u8]) -> String {
    let output = String::from_utf8_lossy(output);
    let last = output.lines().rfind(|line| !line.trim().is_empty());
    last.unwrap_or("unbekannter Fehler").trim().to_string()
}
