use speech::{Speech, SpeechError};
use std::path::PathBuf;

fn speech(name: &str) -> (Speech, PathBuf) {
    let dir = std::env::temp_dir().join(format!("turnier-tt-{name}-{}", std::process::id()));
    (Speech::new(dir.clone()), dir)
}

#[tokio::test]
async fn an_unfinished_download_does_not_speak() {
    let (speech, dir) = speech("unfinished");
    std::fs::create_dir_all(&dir).unwrap();
    std::fs::write(dir.join("installed"), "an older version").unwrap();
    assert!(!speech.installed());
    let spoken = speech.speak(&["Tisch 4".into()], 1.0).await;
    assert!(matches!(spoken, Err(SpeechError::NotInstalled)));

    speech.remove().await.unwrap();
    assert!(!dir.exists());
    speech.remove().await.unwrap();
}

/// Downloads about 400 MB: `cargo test -p speech -- --ignored`.
#[tokio::test]
#[ignore]
async fn the_downloaded_voice_speaks_and_can_be_removed() {
    // A space and an umlaut, as in many a user name.
    let (speech, dir) = speech("Stimme Jörg");
    let cancelled = speech.install(|percent| {
        if percent == 1 {
            speech.cancel();
        }
    });
    assert!(matches!(cancelled.await, Err(SpeechError::Cancelled)));
    assert!(!dir.exists());
    assert_eq!(speech.progress(), None);

    speech.install(|_| {}).await.unwrap();
    assert!(speech.installed());
    assert_eq!(speech.progress(), None);

    let phrases = ["Tisch 4", "Jörg Bäcker", "gegen Dang Tschiu"].map(String::from);
    let started = std::time::Instant::now();
    let normal = speech.speak(&phrases, 1.0).await.unwrap();
    println!("spoken in {:?}", started.elapsed());
    let slow = speech.speak(&phrases, 0.7).await.unwrap();
    assert!(normal.starts_with(b"RIFF"));
    // At least a second of 16-bit sound at 44 100 Hz, and not silence.
    assert!(normal.len() > 88_200, "{}", normal.len());
    let loudest = normal[44..]
        .as_chunks()
        .0
        .iter()
        .map(|&s| i16::from_le_bytes(s).unsigned_abs());
    assert!(loudest.max().unwrap() > 5_000);
    assert!(slow.len() > normal.len() * 13 / 10);

    speech.remove().await.unwrap();
    assert!(!dir.exists());
}
