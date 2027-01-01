use crate::app_state::AppState;
use crate::error::{AppError, AppResult};
use entity::{event, tournament};
use reqwest::{Client, RequestBuilder, StatusCode, header, redirect};
use sea_orm::DatabaseConnection;
use sea_orm::DbErr;
use serde::{Deserialize, Serialize};
use serde_json::json;
use service::EventConsumerService;
use service::EventService;
use service::TournamentService;
use std::collections::HashSet;
use std::env;
use std::future::Future;
use std::path::{Path, PathBuf};
use std::sync::atomic::Ordering;
use tokio::time::{self, Duration, Instant};
use uuid::Uuid;

#[derive(Debug)]
pub enum SyncError {
    Reqwest,
    SeaOrm,
    /// Live refused it; trying again right away changes nothing.
    Refused,
    /// Live lost the tournament and needs all of it again.
    Gone,
    /// The list of open deletions could not be saved.
    File,
}

impl SyncError {
    /// For the user; `None` if it solves itself with the next try.
    fn message(&self) -> Option<&'static str> {
        match self {
            Self::Reqwest => Some(
                "Der Live-Server ist nicht erreichbar. Turnier-TT versucht es weiter und holt alles nach.",
            ),
            Self::Refused => Some(
                "Der Live-Server nimmt die Ergebnisse nicht an. „Verbindung testen“ nennt den Grund.",
            ),
            Self::SeaOrm => Some("Die Ergebnisse lassen sich gerade nicht lesen."),
            Self::File => {
                Some("Turnier-TT kann seine Dateien nicht speichern. Ist die Festplatte voll?")
            }
            Self::Gone => None,
        }
    }
}

impl From<reqwest::Error> for SyncError {
    fn from(err: reqwest::Error) -> Self {
        eprintln!("Reqwest error occurred: {:?}", err);
        if err.status() == Some(StatusCode::GONE) {
            return SyncError::Gone;
        }
        if err.status().is_some_and(|status| status.is_client_error()) {
            return SyncError::Refused;
        }
        SyncError::Reqwest
    }
}

impl From<DbErr> for SyncError {
    fn from(err: DbErr) -> Self {
        eprintln!("SeaOrm error occurred: {:?}", err);
        SyncError::SeaOrm
    }
}

const DEFAULT_LIVE: &str = "https://live.turnier-tt.de";

/// A club's own server from the settings, else the default.
pub fn live_base(tournament: Option<&tournament::Model>) -> String {
    tournament
        .map(|t| t.live_url.trim().to_string())
        .filter(|url| !url.is_empty())
        .unwrap_or_else(default_live_base)
        .trim_end_matches('/')
        .to_string()
}

/// LIVE_URL is for development and tests only.
fn default_live_base() -> String {
    env::var("LIVE_URL")
        .ok()
        .filter(|url| !url.trim().is_empty())
        .unwrap_or_else(|| DEFAULT_LIVE.into())
}

fn live(tournament: &tournament::Model, path: &str) -> String {
    format!("{}{path}", live_base(Some(tournament)))
}

fn signed(request: RequestBuilder, tournament: &tournament::Model) -> RequestBuilder {
    authorized(request, &tournament.live_secret, &tournament.sync_token)
}

fn authorized(request: RequestBuilder, secret: &str, token: &str) -> RequestBuilder {
    let request = request.header("X-Tournament-Secret", secret);
    match token.trim() {
        "" => request,
        key => request.bearer_auth(key),
    }
}

/// Asks Live whether it would take this tournament; the error is a sentence for the user.
pub async fn test_connection(tournament: &tournament::Model) -> Result<(), String> {
    #[derive(Deserialize, Default)]
    struct Answer {
        service: Option<String>,
        error: Option<String>,
    }
    let uuid = tournament.uuid.unwrap_or_default();
    let url = live(tournament, &format!("/api/sync?tournament={uuid}"));
    let client = Client::builder()
        .timeout(Duration::from_secs(10))
        // A redirect would pass here but turn the sync's POST into a GET.
        .redirect(redirect::Policy::none())
        .build()
        .map_err(|err| err.to_string())?;
    let response = signed(client.get(url), tournament)
        .send()
        .await
        .map_err(|_| {
            "Der Server ist nicht erreichbar. Stimmen Adresse und Internet?".to_string()
        })?;
    if response.status().is_redirection() {
        let target = response
            .headers()
            .get(header::LOCATION)
            .and_then(|value| value.to_str().ok())
            .and_then(|value| value.split("/api/").next())
            .unwrap_or("eine andere");
        return Err(format!(
            "Die Adresse leitet weiter auf {target}. Trage diese Adresse ein."
        ));
    }
    match response.json::<Answer>().await.unwrap_or_default() {
        Answer {
            error: Some(error), ..
        } => Err(error),
        Answer {
            service: Some(service),
            ..
        } if service == "turnier-tt-live" => Ok(()),
        _ => Err("Dort läuft kein Turnier-TT Live, oder eine ältere Version.".into()),
    }
}

const DELETION_PAUSE: Duration = Duration::from_secs(30);
const MAX_DELETION_PAUSE: Duration = Duration::from_secs(300);

pub fn spawn_sync_worker(state: &AppState) {
    let state = state.clone();
    let mut changes = state.changes.subscribe();
    tauri::async_runtime::spawn(async move {
        // A Live that accepts but never answers must not hold the sync lock forever.
        let client = Client::builder()
            .timeout(Duration::from_secs(10))
            // Kept through quiet minutes, so a result does not wait for a new TLS handshake.
            .pool_idle_timeout(Duration::from_secs(280))
            .build()
            .expect("HTTP client");
        let deletions = deletions_file(&state);
        // Waits longer each time, so a server that is gone for good holds up the sync ever less.
        let mut next_deletion = Instant::now();
        let mut pause = DELETION_PAUSE;
        let mut failed = Vec::new();

        loop {
            // Also with live sync switched off, as it is after wiping everything.
            let new = read_deletions(&deletions) != failed;
            if new || Instant::now() >= next_deletion {
                if new {
                    pause = DELETION_PAUSE;
                }
                let _sync = state.sync_lock.lock().await;
                if let Err(err) = send_deletions(&state.db, &deletions, &client).await {
                    eprintln!("Error deleting from Live: {err:?}");
                    next_deletion = Instant::now() + pause;
                    pause = (pause * 2).min(MAX_DELETION_PAUSE);
                } else {
                    pause = DELETION_PAUSE;
                }
                failed = read_deletions(&deletions);
            }
            if state.sync_running.load(Ordering::Relaxed) {
                let _sync = state.sync_lock.lock().await;
                // Stopped while it waited for the lock.
                if !state.sync_running.load(Ordering::Relaxed) {
                    continue;
                }
                let sent = send_pending(&state.db, &client, &deletions).await;
                match &sent {
                    // Nothing to send says nothing about the connection.
                    Ok(false) => {}
                    Ok(true) => state.set_live_problem(None),
                    Err(err) => state.set_live_problem(err.message()),
                }
                if let Err(err) = sent {
                    eprintln!("Error sending changes: {err:?}");
                    if matches!(err, SyncError::Gone) {
                        let _ =
                            EventConsumerService::create_or_update_event_consumer(&state.db, None)
                                .await;
                    }
                    drop(_sync);
                    if matches!(err, SyncError::Refused) {
                        let _ = time::timeout(Duration::from_secs(30), changes.changed()).await;
                    } else {
                        time::sleep(Duration::from_secs(1)).await;
                    }
                    continue;
                }
            }
            // The timeout catches writes that announce no change.
            let _ = time::timeout(Duration::from_secs(1), changes.changed()).await;
        }
    });
}

#[derive(Deserialize)]
struct Report {
    match_id: i32,
    result: String,
}

/// Self-scoring: takes over every result players confirmed on Turnier-TT Live, every few seconds.
/// A match the desk already finished keeps its result; either way the report is done.
pub fn spawn_report_worker(state: &AppState) {
    let state = state.clone();
    tauri::async_runtime::spawn(async move {
        // A Live that accepts but never answers must not hold the sync lock forever.
        let client = Client::builder()
            .timeout(Duration::from_secs(10))
            .build()
            .expect("HTTP client");
        let deletions = deletions_file(&state);
        loop {
            time::sleep(Duration::from_secs(3)).await;
            if !state.sync_running.load(Ordering::Relaxed) {
                continue;
            }
            // Not while a restore or the next edition swaps the tournament under it.
            let _sync = state.sync_lock.lock().await;
            if !state.sync_running.load(Ordering::Relaxed) {
                continue;
            }
            match take_over_reports(&state.db, &client, &deletions).await {
                Ok(None) => {}
                Ok(Some(taken)) => {
                    state.set_live_problem(None);
                    if taken > 0 {
                        state.changed();
                    }
                }
                Err(err) => {
                    state.set_live_problem(err.message());
                    eprintln!("Error fetching reports: {err:?}");
                }
            }
        }
    });
}

/// None if players do not report themselves.
async fn take_over_reports(
    db: &DatabaseConnection,
    client: &Client,
    deletions: &Path,
) -> Result<Option<usize>, SyncError> {
    let Some(tournament) = TournamentService::get_tournament(db).await? else {
        return Ok(None);
    };
    if !tournament.self_scoring {
        return Ok(None);
    }
    // Live drops the report of a match that got other players, so it has to know about them first.
    send_pending(db, client, deletions).await?;
    let uuid = tournament.uuid.map(|u| u.to_string()).unwrap_or_default();
    let url = live(&tournament, "/api/reports");
    let reports: Vec<Report> = signed(client.get(format!("{url}?tournament={uuid}")), &tournament)
        .send()
        .await?
        .error_for_status()?
        .json()
        .await?;
    let mut entered = 0;
    let mut done = Vec::new();
    for report in &reports {
        match service::ResultService::enter_open_result(db, report.match_id, &report.result).await {
            Ok(taken) => {
                entered += usize::from(taken);
                done.push(report.match_id);
            }
            // Stays on Live, so it is tried again and the players still see it as reported.
            Err(err) => eprintln!(
                "Reported result for match {} not taken: {err}",
                report.match_id
            ),
        }
    }
    if !done.is_empty() {
        // First the finished matches: one still running without its report looks turned down.
        send_pending(db, client, deletions).await?;
        let match_ids = done;
        signed(client.delete(&url), &tournament)
            .json(&json!({ "tournament": uuid, "match_ids": match_ids }))
            .send()
            .await?
            .error_for_status()?;
    }
    Ok(Some(entered))
}

/// Keeps a request below the 1 MB body limit of common proxies.
const BATCH: usize = 1000;

/// Each after the tables it references.
const TABLES: [&str; 9] = [
    "tournament",
    "division",
    "player",
    "player_division",
    "group",
    "group_player",
    "match",
    "set",
    "team_game",
];

/// Only the last change of every row. Writes go before deletes, so a match that moved off a deleted
/// player survives. A row added and deleted again still sends its delete: Live may have the insert
/// from an attempt whose reply got lost.
fn coalesce(events: Vec<event::Model>) -> Vec<event::Model> {
    let mut seen = HashSet::new();
    let mut last: Vec<_> = events
        .into_iter()
        .rev()
        .filter(|e| {
            let keys: &[&str] = match e.destination_table.as_str() {
                "tournament" => &["uuid"],
                "player_division" => &["player_id", "division_id"],
                "group_player" => &["group_id", "player_id"],
                _ => &["id"],
            };
            let row: Vec<String> = keys.iter().map(|k| e.data[*k].to_string()).collect();
            seen.insert((e.destination_table.clone(), row))
        })
        .collect();
    last.sort_by_key(|e| {
        let rank = TABLES
            .iter()
            .position(|t| *t == e.destination_table)
            .unwrap_or(TABLES.len());
        if e.method == "DELETE" {
            (true, TABLES.len() - rank)
        } else {
            (false, rank)
        }
    });
    last
}

/// False if there was nothing to send. The consumer moves only when everything arrived; after a failure all of it is sent again.
async fn send_pending(
    db: &DatabaseConnection,
    client: &Client,
    deletions: &Path,
) -> Result<bool, SyncError> {
    let last_event_id = EventConsumerService::get_event_consumer(db)
        .await?
        .and_then(|consumer| consumer.latest_event_id)
        .unwrap_or(0);
    let events = EventService::get_events_above_id(db, last_event_id).await?;
    let Some(newest) = events.last().map(|e| e.id) else {
        return Ok(false);
    };
    let Some(tournament) = TournamentService::get_tournament(db).await? else {
        return Ok(false);
    };
    // After a restore Live first drops what it has, or matches missing in the backup would stay.
    delete_before_sync(deletions, client, &tournament).await?;
    let sync_url = live(&tournament, "/api/sync");
    for batch in coalesce(events).chunks(BATCH) {
        signed(client.post(&sync_url), &tournament)
            .json(&json!({ "events": batch, "tournament": { "uuid": tournament.uuid } }))
            .send()
            .await?
            .error_for_status()?;
    }
    EventConsumerService::create_or_update_event_consumer(db, Some(newest)).await?;
    Ok(true)
}

/// Before the transmission stops: sends what is left, and that phones shall not report any more, as nobody fetches
/// that afterwards. False if it did not get through. Call it with the sync lock held.
pub async fn close_on_live(state: &AppState, tournament: &tournament::Model) -> bool {
    let set_self_scoring = |self_scoring| {
        let change = tournament::Model {
            self_scoring,
            ..tournament.clone()
        };
        TournamentService::create_or_update_tournament(&state.db, change)
    };
    let send = async {
        if tournament.self_scoring {
            set_self_scoring(false).await?;
        }
        send_pending(&state.db, &Client::new(), &deletions_file(state)).await
    };
    let sent = matches!(time::timeout(Duration::from_secs(5), send).await, Ok(Ok(_)));
    // The setting itself stays, for the next start.
    if tournament.self_scoring
        && let Err(err) = set_self_scoring(true).await
    {
        eprintln!("Error keeping the setting for reported results: {err:?}");
    }
    sent
}

/// A tournament that is gone here and still has to disappear from Live.
#[derive(Serialize, Deserialize, Debug, PartialEq)]
struct Deletion {
    base: String,
    uuid: Uuid,
    secret: String,
    token: String,
}

/// What Live has not deleted yet. A file, because wiping and restoring replace every table.
pub fn deletions_file(state: &AppState) -> PathBuf {
    crate::data_dir(&state.app).join("live-deletions.json")
}

fn read_deletions(file: &Path) -> Vec<Deletion> {
    std::fs::read_to_string(file)
        .ok()
        .and_then(|json| serde_json::from_str(&json).ok())
        .unwrap_or_default()
}

/// Written aside first, so a crash leaves the old list and not half of the new one.
fn write_deletions(file: &Path, deletions: &[Deletion]) -> std::io::Result<()> {
    let new = file.with_extension("new");
    std::fs::write(&new, serde_json::to_string(deletions)?)?;
    std::fs::rename(new, file)
}

impl Deletion {
    /// None for a tournament without uuid, which Live cannot have.
    fn of(tournament: &tournament::Model) -> Option<Self> {
        Some(Self {
            base: live_base(Some(tournament)),
            uuid: tournament.uuid?,
            secret: tournament.live_secret.clone(),
            token: tournament.sync_token.clone(),
        })
    }

    /// The same tournament on the same server, whatever its key was at the time.
    fn same(&self, other: &Self) -> bool {
        self.uuid == other.uuid && self.base == other.base
    }
}

/// Runs `replace`, which takes the tournament off this computer, and has the sync worker delete it
/// from Live as soon as that can be reached. Also if it was never published, as far as we know: a
/// backup or a new server address makes the app forget that. Call it with the sync lock held.
pub async fn delete_from_live_after<T>(
    file: &Path,
    tournament: Option<&tournament::Model>,
    replace: impl Future<Output = Result<T, DbErr>>,
) -> AppResult<T> {
    let Some(new) = tournament.and_then(Deletion::of) else {
        return Ok(replace.await?);
    };
    let before = read_deletions(file);
    let mut deletions = read_deletions(file);
    deletions.retain(|old| !old.same(&new));
    deletions.push(new);
    // First, because afterwards the key is gone. After a crash in between, Live asks for all of it
    // again.
    let save = |deletions: &[Deletion]| {
        write_deletions(file, deletions).map_err(|err| {
            AppError::Invalid(format!(
                "{} lässt sich nicht speichern: {err}",
                file.display()
            ))
        })
    };
    save(&deletions)?;
    match replace.await {
        Ok(done) => Ok(done),
        Err(err) => {
            save(&before)?;
            Err(err.into())
        }
    }
}

/// The next edition leaves the old one on Live, also if a restored backup was still to replace it.
pub fn keep_on_live(file: &Path, tournament: &tournament::Model) {
    let mut deletions = read_deletions(file);
    let open = deletions.len();
    if let Some(kept) = Deletion::of(tournament) {
        deletions.retain(|deletion| !deletion.same(&kept));
    }
    if deletions.len() < open
        && let Err(err) = write_deletions(file, &deletions)
    {
        eprintln!("Error keeping the tournament on Live: {err}");
    }
}

/// Sends everything that waits, and keeps what did not arrive. A restored tournament stays on Live while the
/// transmission is off, as nothing would fill its page again; `delete_before_sync` comes with the next start.
async fn send_deletions(
    db: &DatabaseConnection,
    file: &Path,
    client: &Client,
) -> Result<(), SyncError> {
    let mut left = read_deletions(file);
    if left.is_empty() {
        return Ok(());
    }
    let kept = TournamentService::get_tournament(db)
        .await?
        .filter(|open| !open.sync_data)
        .and_then(|open| open.uuid);
    let mut result = Ok(());
    let mut i = 0;
    while i < left.len() {
        if kept == Some(left[i].uuid) {
            i += 1;
        } else if let Err(err) = send_deletion(client, &left[i]).await {
            result = Err(err);
            i += 1;
        } else {
            left.remove(i);
            write_deletions(file, &left).map_err(|_| SyncError::File)?;
        }
    }
    result
}

/// With the key as it is now: it may have been corrected since. What waits for another server does
/// not hold up this one.
async fn delete_before_sync(
    file: &Path,
    client: &Client,
    tournament: &tournament::Model,
) -> Result<(), SyncError> {
    let Some(current) = Deletion::of(tournament) else {
        return Ok(());
    };
    let mut deletions = read_deletions(file);
    if !deletions.iter().any(|deletion| deletion.same(&current)) {
        return Ok(());
    }
    send_deletion(client, &current).await?;
    deletions.retain(|deletion| !deletion.same(&current));
    write_deletions(file, &deletions).map_err(|_| SyncError::File)
}

async fn send_deletion(client: &Client, deletion: &Deletion) -> Result<(), SyncError> {
    let request = client
        .post(format!("{}/api/delete", deletion.base))
        .json(&json!({ "id": deletion.uuid }));
    let response = authorized(request, &deletion.secret, &deletion.token)
        .send()
        .await?;
    let Err(err) = response.error_for_status_ref() else {
        // Live answers with nothing; a page is the login of a public Wi-Fi.
        return match response.text().await?.is_empty() {
            true => Ok(()),
            false => Err(SyncError::Reqwest),
        };
    };
    // Live does not have it, or it belongs to someone else: nothing left to do. A proxy in front of
    // a stopped Live answers 404 too, but without Live's explanation.
    let settled = matches!(
        response.status(),
        StatusCode::NOT_FOUND | StatusCode::FORBIDDEN
    );
    if settled
        && response
            .json::<serde_json::Value>()
            .await
            .is_ok_and(|body| body.get("error").is_some())
    {
        return Ok(());
    }
    Err(err.into())
}

#[cfg(test)]
mod tests {
    use super::*;
    use migration::{Migrator, MigratorTrait};
    use sea_orm::Database;
    use std::sync::{Arc, Mutex};

    #[test]
    fn only_the_last_change_of_a_row_is_sent_in_an_order_live_accepts() {
        let log = [
            ("player", "INSERT", json!({ "id": 1 })),
            ("player", "INSERT", json!({ "id": 2 })),
            ("match", "INSERT", json!({ "id": 1, "player1": 1 })),
            ("set", "INSERT", json!({ "id": 1 })),
            ("set", "DELETE", json!({ "id": 1 })),
            (
                "player_division",
                "INSERT",
                json!({ "player_id": 2, "division_id": 1 }),
            ),
            (
                "player_division",
                "DELETE",
                json!({ "player_id": 2, "division_id": 1 }),
            ),
            (
                "player_division",
                "INSERT",
                json!({ "player_id": 2, "division_id": 1 }),
            ),
            (
                "player_division",
                "INSERT",
                json!({ "player_id": 2, "division_id": 3 }),
            ),
            ("match", "UPDATE", json!({ "id": 1, "player1": 2 })),
            ("player", "DELETE", json!({ "id": 1 })),
            ("division", "UPDATE", json!({ "id": 1 })),
        ];
        let events = log
            .into_iter()
            .zip(1..)
            .map(|((table, method, data), id)| event::Model {
                id,
                destination_table: table.into(),
                method: method.into(),
                data,
            });
        let sent: Vec<i32> = coalesce(events.collect()).iter().map(|e| e.id).collect();
        assert_eq!(sent, [12, 2, 9, 8, 10, 5, 11]);
    }

    #[test]
    fn a_full_batch_of_matches_fits_through_a_proxy() {
        let data = json!({
            "id": 100000, "group_id": 100000, "player1": 100000, "player2": 100000,
            "division_id": 1000, "match_date": "2026-12-23T10:00:00.000Z", "table_name": "100",
            "match_type": "group", "winner": 100000, "parent_match_id": 100000, "round": 10,
            "done": 1, "place": 100, "walkover": 1, "bracket": "winners"
        });
        let event = event::Model {
            id: 1000000,
            destination_table: "match".into(),
            method: "UPDATE".into(),
            data,
        };
        assert!(json!(vec![event; BATCH]).to_string().len() < 900_000);
    }

    fn own_server(live_url: &str) -> tournament::Model {
        tournament::Model {
            id: 1,
            uuid: Some(Uuid::new_v4()),
            name: String::new(),
            place: String::new(),
            print_on_shout: false,
            sync_data: true,
            printer: String::new(),
            table_number: 8,
            sync_token: String::new(),
            live_url: live_url.into(),
            self_scoring: false,
            clicktt_file: None,
            live_secret: String::new(),
        }
    }

    #[test]
    fn an_own_server_in_the_settings_wins() {
        assert_eq!(
            live(&own_server(" https://live.meinverein.de/ "), "/api/sync"),
            "https://live.meinverein.de/api/sync"
        );
    }

    /// A Live that answers every request with `status` and `body`, and writes down the paths.
    async fn live_server(
        status: axum::http::StatusCode,
        body: &'static str,
    ) -> (String, Arc<Mutex<Vec<String>>>) {
        let paths = Arc::new(Mutex::new(Vec::new()));
        let seen = Arc::clone(&paths);
        let router = axum::Router::new().fallback(move |uri: axum::http::Uri| async move {
            seen.lock().unwrap().push(uri.path().to_owned());
            (status, body)
        });
        let listener = tokio::net::TcpListener::bind("127.0.0.1:0").await.unwrap();
        let base = format!("http://{}", listener.local_addr().unwrap());
        tokio::spawn(async move { axum::serve(listener, router).await });
        (base, paths)
    }

    /// The list of open deletions, removed again after the test.
    struct List(PathBuf);

    impl List {
        fn new(name: &str) -> Self {
            let name = format!("turnier-tt-{name}-{}.json", std::process::id());
            Self(env::temp_dir().join(name))
        }
    }

    impl Drop for List {
        fn drop(&mut self) {
            let _ = std::fs::remove_file(&self.0);
        }
    }

    async fn delete(list: &List, tournament: &tournament::Model) {
        delete_from_live_after(&list.0, Some(tournament), async { Ok(()) })
            .await
            .unwrap();
    }

    /// A tournament on `base`, with everything still to send.
    async fn database(base: &str) -> (DatabaseConnection, tournament::Model) {
        let db = Database::connect("sqlite::memory:").await.unwrap();
        Migrator::up(&db, None).await.unwrap();
        crate::triggers::create_triggers(&db).await.unwrap();
        TournamentService::create_or_update_tournament(&db, own_server(base))
            .await
            .unwrap();
        let tournament = TournamentService::get_tournament(&db)
            .await
            .unwrap()
            .unwrap();
        (db, tournament)
    }

    #[tokio::test]
    async fn a_deletion_waits_until_live_answers() {
        let list = List::new("wait");
        let (db, _) = database("").await;
        // Nobody listens on port 1.
        let mut gone = own_server("http://127.0.0.1:1");
        delete(&list, &gone).await;
        delete(&list, &gone).await;
        assert!(send_deletions(&db, &list.0, &Client::new()).await.is_err());
        assert_eq!(read_deletions(&list.0).len(), 1);

        let (base, paths) = live_server(axum::http::StatusCode::OK, "").await;
        gone.live_url = base;
        delete(&list, &gone).await;
        // The one that cannot be reached holds up no other.
        assert!(send_deletions(&db, &list.0, &Client::new()).await.is_err());
        assert_eq!(*paths.lock().unwrap(), ["/api/delete"]);
        assert_eq!(read_deletions(&list.0).len(), 1);
    }

    #[tokio::test]
    async fn only_an_answer_from_live_itself_settles_a_deletion() {
        use axum::http::StatusCode;
        let (db, _) = database("").await;
        for (status, body, left) in [
            (
                StatusCode::NOT_FOUND,
                r#"{"error":"Noch nicht übertragen."}"#,
                0,
            ),
            (StatusCode::NOT_FOUND, "no route", 1),
            (StatusCode::OK, "", 0),
            (StatusCode::OK, "<html>Wi-Fi login</html>", 1),
        ] {
            let list = List::new("settle");
            let (base, _) = live_server(status, body).await;
            delete(&list, &own_server(&base)).await;
            let _ = send_deletions(&db, &list.0, &Client::new()).await;
            assert_eq!(read_deletions(&list.0).len(), left, "{body}");
        }
    }

    #[tokio::test]
    async fn a_restored_tournament_stays_on_live_while_the_transmission_is_off() {
        let list = List::new("off");
        let (base, paths) = live_server(axum::http::StatusCode::OK, "").await;
        let (db, mut restored) = database(&base).await;
        restored.sync_data = false;
        TournamentService::create_or_update_tournament(&db, restored.clone())
            .await
            .unwrap();
        delete(&list, &restored).await;
        delete(&list, &own_server(&base)).await;

        send_deletions(&db, &list.0, &Client::new()).await.unwrap();
        assert_eq!(*paths.lock().unwrap(), ["/api/delete"]);
        let left = read_deletions(&list.0);
        assert_eq!(left.len(), 1);
        assert_eq!(Some(left[0].uuid), restored.uuid);
    }

    #[tokio::test]
    async fn a_restored_tournament_is_deleted_before_it_is_sent_again() {
        let list = List::new("restore");
        let (base, paths) = live_server(axum::http::StatusCode::OK, "").await;
        let (db, restored) = database(&base).await;
        delete(&list, &restored).await;

        send_pending(&db, &Client::new(), &list.0).await.unwrap();
        assert_eq!(*paths.lock().unwrap(), ["/api/delete", "/api/sync"]);
        assert!(read_deletions(&list.0).is_empty());
    }

    #[tokio::test]
    async fn a_deletion_for_an_old_server_does_not_stop_the_new_one() {
        let list = List::new("moved");
        let (base, paths) = live_server(axum::http::StatusCode::OK, "").await;
        let (db, restored) = database(&base).await;
        let old = tournament::Model {
            live_url: "http://127.0.0.1:1".into(),
            ..restored
        };
        delete(&list, &old).await;

        send_pending(&db, &Client::new(), &list.0).await.unwrap();
        assert_eq!(*paths.lock().unwrap(), ["/api/sync"]);
        assert_eq!(read_deletions(&list.0).len(), 1);
    }

    #[tokio::test]
    async fn a_corrected_key_also_counts_for_an_open_deletion() {
        let list = List::new("key");
        let router = axum::Router::new().fallback(|headers: axum::http::HeaderMap| async move {
            match headers.get("authorization") {
                Some(key) if key == "Bearer right" => axum::http::StatusCode::OK,
                _ => axum::http::StatusCode::UNAUTHORIZED,
            }
        });
        let listener = tokio::net::TcpListener::bind("127.0.0.1:0").await.unwrap();
        let base = format!("http://{}", listener.local_addr().unwrap());
        tokio::spawn(async move { axum::serve(listener, router).await });
        let (db, restored) = database(&base).await;
        let key = |sync_token: &str| tournament::Model {
            sync_token: sync_token.into(),
            ..restored.clone()
        };
        delete(&list, &key("wrong")).await;
        TournamentService::create_or_update_tournament(&db, key("right"))
            .await
            .unwrap();

        send_pending(&db, &Client::new(), &list.0).await.unwrap();
        assert!(read_deletions(&list.0).is_empty());
    }

    #[tokio::test]
    async fn a_failed_restore_and_the_next_edition_delete_nothing() {
        let list = List::new("undo");
        let tournament = own_server("http://127.0.0.1:1");
        let failing = async { Err::<(), _>(DbErr::Custom("Keine Sicherung".into())) };
        let failed = delete_from_live_after(&list.0, Some(&tournament), failing).await;
        assert!(failed.is_err());
        assert!(read_deletions(&list.0).is_empty());

        delete(&list, &tournament).await;
        keep_on_live(&list.0, &tournament);
        assert!(read_deletions(&list.0).is_empty());
    }
}
