use speech::{Speech, SpeechError};

fn speech(name: &str) -> (Speech, std::path::PathBuf) {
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

/// Downloads about 170 MB: `cargo test -p speech -- --ignored`.
#[tokio::test]
#[ignore]
async fn the_downloaded_voice_speaks_and_can_be_removed() {
    // A space and an umlaut, as in many a user name.
    let (speech, dir) = speech("Stimme Jörg");
    assert!(speech.supported());
    speech.install(|_| {}).await.unwrap();
    assert!(speech.installed());

    let lines = ["Tisch 4", "Jörg Bäcker", "gegen Dang Tschiu"].map(String::from);
    let started = std::time::Instant::now();
    let normal = speech.speak(&lines, 1.0).await.unwrap();
    println!("spoken in {:?}", started.elapsed());
    let slow = speech.speak(&lines, 0.7).await.unwrap();
    assert!(normal.starts_with(b"RIFF"));
    // At least a second of 16-bit sound at 22 050 Hz.
    assert!(normal.len() > 44_100, "{}", normal.len());
    assert!(slow.len() > normal.len() * 11 / 10);

    speech.remove().await.unwrap();
    assert!(!dir.exists());
}
