use crate::app_state::AppState;
use entity::{event, tournament};
use reqwest::{Client, RequestBuilder, StatusCode, header, redirect};
use sea_orm::DatabaseConnection;
use sea_orm::DbErr;
use serde::Deserialize;
use serde_json::json;
use service::EventConsumerService;
use service::EventService;
use service::TournamentService;
use std::collections::HashSet;
use std::env;
use std::sync::atomic::Ordering;
use tokio::time::{self, Duration};

#[derive(Debug)]
pub enum SyncError {
    Reqwest,
    SeaOrm,
    /// Live refused it; trying again right away changes nothing.
    Refused,
    /// Live lost the tournament and needs all of it again.
    Gone,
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

const DEFAULT_LIVE: &str = "https://turnier-tt-live.tobeytg.de";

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
    let request = request.header("X-Tournament-Secret", &tournament.live_secret);
    match tournament.sync_token.trim() {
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

        loop {
            if state.sync_running.load(Ordering::Relaxed) {
                let _sync = state.sync_lock.lock().await;
                if let Err(err) = send_pending(&state.db, &client).await {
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
        loop {
            time::sleep(Duration::from_secs(3)).await;
            if !state.sync_running.load(Ordering::Relaxed) {
                continue;
            }
            // Not while a restore or the next edition swaps the tournament under it.
            let _sync = state.sync_lock.lock().await;
            match take_over_reports(&state.db, &client).await {
                Ok(0) => {}
                Ok(_) => state.changed(),
                Err(err) => eprintln!("Error fetching reports: {err:?}"),
            }
        }
    });
}

async fn take_over_reports(db: &DatabaseConnection, client: &Client) -> Result<usize, SyncError> {
    let Some(tournament) = TournamentService::get_tournament(db).await? else {
        return Ok(0);
    };
    if !tournament.self_scoring {
        return Ok(0);
    }
    // Live drops the report of a match that got other players, so it has to know about them first.
    send_pending(db, client).await?;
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
        let match_ids = done;
        signed(client.delete(&url), &tournament)
            .json(&json!({ "tournament": uuid, "match_ids": match_ids }))
            .send()
            .await?
            .error_for_status()?;
    }
    Ok(entered)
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

/// The consumer moves only when everything arrived; after a failure all of it is sent again.
async fn send_pending(db: &DatabaseConnection, client: &Client) -> Result<(), SyncError> {
    let last_event_id = EventConsumerService::get_event_consumer(db)
        .await?
        .and_then(|consumer| consumer.latest_event_id)
        .unwrap_or(0);
    let events = EventService::get_events_above_id(db, last_event_id).await?;
    let Some(newest) = events.last().map(|e| e.id) else {
        return Ok(());
    };
    let Some(tournament) = TournamentService::get_tournament(db).await? else {
        return Ok(());
    };
    let sync_url = live(&tournament, "/api/sync");
    for batch in coalesce(events).chunks(BATCH) {
        signed(client.post(&sync_url), &tournament)
            .json(&json!({ "events": batch, "tournament": { "uuid": tournament.uuid } }))
            .send()
            .await?
            .error_for_status()?;
    }
    EventConsumerService::create_or_update_event_consumer(db, Some(newest)).await?;
    Ok(())
}

pub async fn delete_all_data(db: &DatabaseConnection) -> Result<(), SyncError> {
    delete_from_live(TournamentService::get_tournament(db).await?).await
}

pub async fn delete_from_live(tournament: Option<tournament::Model>) -> Result<(), SyncError> {
    let Some(tournament) = tournament else {
        return Ok(());
    };
    let client = Client::builder().timeout(Duration::from_secs(10)).build()?;
    signed(client.post(live(&tournament, "/api/delete")), &tournament)
        .json(&json!({ "id": tournament.uuid }))
        .send()
        .await?
        .error_for_status()?;
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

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

    #[test]
    fn an_own_server_in_the_settings_wins() {
        let tournament = entity::tournament::Model {
            id: 1,
            uuid: None,
            name: String::new(),
            place: String::new(),
            print_on_shout: false,
            sync_data: true,
            printer: String::new(),
            table_number: 8,
            sync_token: String::new(),
            live_url: " https://live.meinverein.de/ ".into(),
            self_scoring: false,
            clicktt_file: None,
            live_secret: String::new(),
        };
        assert_eq!(
            super::live(&tournament, "/api/sync"),
            "https://live.meinverein.de/api/sync"
        );
    }
}
