use crate::app_state::AppState;
use entity::{event, tournament};
use reqwest::Client;
use sea_orm::DatabaseConnection;
use sea_orm::DbErr;
use serde::Deserialize;
use serde_json::json;
use service::EventConsumerService;
use service::EventService;
use service::TournamentService;
use std::env;
use std::sync::{Arc, atomic::Ordering};
use tokio::time::{self, Duration};

#[derive(Debug)]
pub enum SyncError {
    Reqwest,
    SeaOrm,
    MissingSyncUrl,
}

impl From<reqwest::Error> for SyncError {
    fn from(err: reqwest::Error) -> Self {
        eprintln!("Reqwest error occurred: {:?}", err);
        SyncError::Reqwest
    }
}

impl From<DbErr> for SyncError {
    fn from(err: DbErr) -> Self {
        eprintln!("SeaOrm error occurred: {:?}", err);
        SyncError::SeaOrm
    }
}

/// The address of Turnier-TT Live, e.g. `https://live.example.de`: the one in the settings for a
/// club's own server, else LIVE_URL from the environment (development), else the one built in.
pub fn live_base(tournament: Option<&tournament::Model>) -> Option<String> {
    tournament
        .map(|t| t.live_url.trim().to_string())
        .filter(|url| !url.is_empty())
        .or_else(default_live_base)
        .map(|url| url.trim_end_matches('/').to_string())
}

/// The address built into this app, unless a club enters its own.
pub fn default_live_base() -> Option<String> {
    env::var("LIVE_URL")
        .ok()
        .or(option_env!("LIVE_URL").map(String::from))
        .filter(|url| !url.trim().is_empty())
}

fn live(tournament: Option<&tournament::Model>, path: &str) -> Result<String, SyncError> {
    live_base(tournament)
        .map(|base| format!("{base}{path}"))
        .ok_or(SyncError::MissingSyncUrl)
}

/// The token entered in the settings; LIVE_SYNC_TOKEN from the environment only as a development fallback.
fn sync_token(tournament: Option<&tournament::Model>) -> Result<String, SyncError> {
    match tournament.map(|t| t.sync_token.trim()) {
        Some(token) if !token.is_empty() => Ok(token.to_string()),
        _ => env::var("LIVE_SYNC_TOKEN").map_err(|_| SyncError::MissingSyncUrl),
    }
}

pub fn spawn_sync_worker(state: &AppState) {
    let db = Arc::clone(&state.db);
    let running = Arc::clone(&state.sync_running);
    let lock = Arc::clone(&state.sync_lock);

    tauri::async_runtime::spawn(async move {
        // A Live that accepts but never answers must not hold the sync lock forever.
        let client = Client::builder()
            .timeout(Duration::from_secs(10))
            .build()
            .expect("HTTP client");
        let limit = 20;

        loop {
            if !running.load(Ordering::Relaxed) {
                time::sleep(Duration::from_secs(1)).await;
                continue;
            }

            let guard = lock.lock().await;
            let last_event_id = match EventConsumerService::get_event_consumer(&db).await {
                Ok(Some(ec)) => ec.latest_event_id.unwrap_or(0),
                _ => 0,
            };

            let events = match EventService::get_events_above_id(&db, last_event_id, limit).await {
                Ok(events) => events,
                Err(err) => {
                    eprintln!("Error fetching events: {:?}", err);
                    drop(guard);
                    time::sleep(Duration::from_secs(1)).await;
                    continue;
                }
            };

            if events.is_empty() {
                drop(guard);
                time::sleep(Duration::from_secs(1)).await;
                continue;
            }

            let mut failed = false;
            for event in &events {
                // Stop at the first failure: a later success would move the consumer past it.
                if let Err(err) = send_event_data(&db, &client, event).await {
                    eprintln!("Error sending event {}: {:?}", event.id, err);
                    failed = true;
                    break;
                }
            }

            drop(guard);
            if failed || events.len() < limit {
                time::sleep(Duration::from_secs(1)).await;
            }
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
    let token = sync_token(Some(&tournament))?;
    let uuid = tournament.uuid.map(|u| u.to_string()).unwrap_or_default();
    let url = live(Some(&tournament), "/api/reports")?;
    let reports: Vec<Report> = client
        .get(format!("{url}?tournament={uuid}"))
        .bearer_auth(&token)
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
        client
            .delete(&url)
            .bearer_auth(&token)
            .json(&json!({ "tournament": uuid, "match_ids": match_ids }))
            .send()
            .await?
            .error_for_status()?;
    }
    Ok(entered)
}

pub async fn send_event_data(
    db: &DatabaseConnection,
    client: &Client,
    event: &event::Model,
) -> Result<(), SyncError> {
    let tournament = TournamentService::get_tournament(db).await?;
    let token = sync_token(tournament.as_ref())?;
    let mut tournament_json = json!(tournament);
    if let Some(fields) = tournament_json.as_object_mut() {
        fields.remove("sync_token");
        fields.remove("live_url");
    }
    let event_json = json!({
        "event": event,
        "tournament": tournament_json,
    });
    let sync_url = live(tournament.as_ref(), "/api/sync")?;
    let res = client
        .post(&sync_url)
        .bearer_auth(token)
        .json(&event_json)
        .send()
        .await?;

    res.error_for_status()?;
    EventConsumerService::create_or_update_event_consumer(db, Some(event.id)).await?;
    Ok(())
}

pub async fn delete_all_data(db: &DatabaseConnection) -> Result<String, SyncError> {
    delete_from_live(TournamentService::get_tournament(db).await?).await
}

pub async fn delete_from_live(tournament: Option<tournament::Model>) -> Result<String, SyncError> {
    let client = Client::builder().timeout(Duration::from_secs(10)).build()?;
    let sync_url = live(tournament.as_ref(), "/api/delete")?;
    let token = sync_token(tournament.as_ref())?;
    let tournament_id = tournament.and_then(|t| t.uuid);
    let res = client
        .post(&sync_url)
        .bearer_auth(token)
        .json(&json!({ "id": tournament_id }))
        .send()
        .await?;

    if res.status().is_success() {
        Ok("All data deleted successfully".to_string())
    } else {
        println!("Failed to delete all data: {:?}", res.status());
        Err(SyncError::Reqwest)
    }
}

#[cfg(test)]
mod tests {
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
        };
        assert_eq!(
            super::live(Some(&tournament), "/api/sync").unwrap(),
            "https://live.meinverein.de/api/sync"
        );
    }
}
