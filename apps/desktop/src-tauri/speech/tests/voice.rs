use speech::{Speech, SpeechError};
use std::path::PathBuf;
use std::sync::Arc;

fn speech(name: &str) -> (Speech, PathBuf) {
    let dir = std::env::temp_dir().join(format!("turnier-tt-{name}-{}", std::process::id()));
    (Speech::new(dir.clone()), dir)
}

#[tokio::test]
async fn an_unfinished_installation_does_not_speak() {
    let (speech, dir) = speech("unfinished");
    std::fs::create_dir_all(dir.join("python")).unwrap();
    std::fs::write(dir.join("installed"), "an older version").unwrap();
    assert!(!speech.installed());
    let spoken = speech.speak(&["Tisch 4".into()], 1.0).await;
    assert!(matches!(spoken, Err(SpeechError::NotInstalled)));

    speech.remove().await.unwrap();
    assert!(!dir.exists());
    speech.remove().await.unwrap();
}

#[tokio::test]
async fn stopping_ends_a_running_installation_and_leaves_nothing() {
    let (speech, dir) = speech("stopped");
    if !speech.supported() {
        return;
    }
    let speech = Arc::new(speech);
    let running = speech.clone();
    let installing = tokio::spawn(async move { running.install(|_| {}).await });
    while speech.progress().is_none() {
        tokio::task::yield_now().await;
    }
    assert!(matches!(speech.remove().await, Err(SpeechError::Busy)));

    let stopping = speech.clone();
    tokio::task::spawn_blocking(move || stopping.stop())
        .await
        .unwrap();
    let result = installing.await.unwrap();
    assert!(matches!(result, Err(SpeechError::Stopped)));
    assert_eq!(speech.progress(), None);
    assert!(!dir.exists());
}

/// Where ONNX Runtime keeps a device id and its reports on Linux and macOS, unless telemetry is off.
fn telemetry_dirs() -> Vec<PathBuf> {
    let home = std::env::home_dir().unwrap();
    [".cache", "Library/Caches", "Library/Application Support"]
        .map(|dir| home.join(dir).join("Microsoft/DeveloperTools/.onnxruntime"))
        .into_iter()
        .filter(|dir| dir.exists())
        .collect()
}

/// Downloads about 170 MB: `cargo test -p speech -- --ignored`.
#[tokio::test]
#[ignore]
async fn the_downloaded_voice_speaks_and_can_be_removed() {
    // A space and an umlaut, as in many a user name.
    let (speech, dir) = speech("Stimme Jörg");
    assert!(speech.supported());
    let telemetry = telemetry_dirs();
    speech.install(|_| {}).await.unwrap();
    assert!(speech.installed());
    assert_eq!(speech.progress(), None);

    let lines = ["Tisch 4", "Jörg Bäcker", "gegen Dang Tschiu"].map(String::from);
    let started = std::time::Instant::now();
    let normal = speech.speak(&lines, 1.0).await.unwrap();
    println!("spoken in {:?}", started.elapsed());
    let slow = speech.speak(&lines, 0.7).await.unwrap();
    assert!(normal.starts_with(b"RIFF"));
    // At least a second of 16-bit sound at 22 050 Hz.
    assert!(normal.len() > 44_100, "{}", normal.len());
    assert!(slow.len() > normal.len() * 11 / 10);
    assert_eq!(telemetry_dirs(), telemetry);

    speech.remove().await.unwrap();
    assert!(!dir.exists());
}
