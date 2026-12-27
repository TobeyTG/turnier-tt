use crate::SpeechError;
use sha2::{Digest, Sha256};
use std::path::Path;
use std::time::Duration;
use tokio::io::AsyncWriteExt;

#[derive(Clone, Copy)]
pub struct Download {
    /// In the folder of the voice.
    pub name: &'static str,
    pub url: &'static str,
    pub sha256: &'static str,
    pub size: u64,
}

pub fn client() -> Result<reqwest::Client, SpeechError> {
    Ok(reqwest::Client::builder()
        .connect_timeout(Duration::from_secs(15))
        .read_timeout(Duration::from_secs(30))
        .build()?)
}

/// Saves the file at `url` and fails unless it is exactly the expected one.
pub async fn fetch(
    client: &reqwest::Client,
    url: &str,
    Download { sha256, size, .. }: Download,
    to: &Path,
    mut received: impl FnMut(u64),
) -> Result<(), SpeechError> {
    let mut response = client.get(url).send().await?.error_for_status()?;
    let mut file = tokio::fs::File::create(to).await?;
    let (mut hash, mut length) = (Sha256::new(), 0);
    while let Some(chunk) = response.chunk().await? {
        length += chunk.len() as u64;
        if length > size {
            return Err(SpeechError::Checksum);
        }
        hash.update(&chunk);
        file.write_all(&chunk).await?;
        received(chunk.len() as u64);
    }
    // Written for good before the voice counts as installed, even if the power fails.
    // `flush` first: only it reports that the last write failed.
    file.flush().await?;
    file.sync_all().await?;
    if hex(&hash.finalize()) != sha256 {
        return Err(SpeechError::Checksum);
    }
    Ok(())
}

pub fn hex(bytes: &[u8]) -> String {
    bytes.iter().map(|byte| format!("{byte:02x}")).collect()
}

#[cfg(test)]
mod tests {
    use super::*;
    use axum::{Router, routing::get};

    /// "Turnier"
    const FILE: Download = Download {
        name: "",
        url: "",
        sha256: "4ef7848c4dd633bbcd1a6074f0916453d764f19b42e99af4e3154dd914ea541f",
        size: 7,
    };

    async fn fetch_from(body: &'static str) -> Result<u64, SpeechError> {
        let listener = tokio::net::TcpListener::bind("127.0.0.1:0").await.unwrap();
        let url = format!("http://{}/", listener.local_addr().unwrap());
        let app = Router::new().route("/", get(move || async move { body }));
        tokio::spawn(async move { axum::serve(listener, app).await });
        let to =
            std::env::temp_dir().join(format!("turnier-tt-fetch-{}-{body}", std::process::id()));
        let mut total = 0;
        let result = fetch(&client().unwrap(), &url, FILE, &to, |n| total += n).await;
        std::fs::remove_file(to).unwrap();
        result.map(|()| total)
    }

    #[tokio::test]
    async fn says_whether_the_file_or_the_connection_is_missing() {
        let listener = tokio::net::TcpListener::bind("127.0.0.1:0").await.unwrap();
        let url = format!("http://{}/", listener.local_addr().unwrap());
        let to = std::env::temp_dir().join(format!("turnier-tt-missing-{}", std::process::id()));
        let get = || async { fetch(&client().unwrap(), &url, FILE, &to, |_| {}).await };
        let server = tokio::spawn(async move { axum::serve(listener, Router::new()).await });
        assert!(matches!(get().await, Err(SpeechError::Gone(404))));
        server.abort();
        let _ = server.await;
        let error = get().await.unwrap_err();
        assert!(matches!(error, SpeechError::Offline(_)));
        assert!(!error.to_string().contains("http"), "{error}");
    }

    #[tokio::test]
    async fn only_the_expected_file_is_accepted() {
        assert_eq!(fetch_from("Turnier").await.unwrap(), 7);
        for other in ["Turnler", "Turn", "Turnier-TT"] {
            assert!(matches!(
                fetch_from(other).await,
                Err(SpeechError::Checksum)
            ));
        }
    }
}
