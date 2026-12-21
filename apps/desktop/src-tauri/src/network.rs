//! Several computers run one tournament over the local network. The host keeps the database
//! and answers over HTTP; a connected computer forwards every command to it and reloads
//! whenever the host reports a change.

use crate::app_state::{AppState, Changed};
use crate::commands;
use crate::error::{AppError, AppResult};
use axum::extract::{Path, Query, State as Axum};
use axum::http::{HeaderMap, StatusCode};
use axum::routing::{get, post};
use axum::{Json, Router};
use serde::{Deserialize, Serialize};
use serde_json::{Value, json};
use std::path::PathBuf;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, LazyLock, Mutex};
use std::time::Duration;
use tauri::async_runtime::{self, JoinHandle};
use tauri::ipc::{Invoke, InvokeBody, InvokeError};
use tauri::{AppHandle, Manager, State};
use tauri_specta::Event;

pub const PORT: u16 = 7373;

/// What a connected computer still does itself: printing, its windows and these settings.
const LOCAL: &[&str] = &[
    "get_printers",
    "print_pdf",
    "generate_test_sheet",
    "close_splashscreen",
    "create_window",
    "get_network",
    "set_hosting",
    "connect_host",
    "disconnect_host",
];

static HTTP: LazyLock<reqwest::Client> = LazyLock::new(reqwest::Client::new);

#[derive(Serialize, Deserialize, Default, Clone)]
struct Config {
    hosting: bool,
    code: String,
    host: Option<Remote>,
}

#[derive(Serialize, Deserialize, Clone)]
struct Remote {
    address: String,
    code: String,
}

struct Client {
    remote: Remote,
    connected: Arc<AtomicBool>,
    stop: Arc<AtomicBool>,
}

struct Hosting {
    task: JoinHandle<()>,
    stopped: Arc<AtomicBool>,
}

#[derive(Default)]
pub struct Network {
    inner: Mutex<Inner>,
}

#[derive(Default)]
struct Inner {
    config: Config,
    hosting: Option<Hosting>,
    client: Option<Client>,
}

#[derive(Serialize, specta::Type)]
pub struct NetworkStatus {
    /// Other computers may connect to this one.
    hosting: bool,
    /// The code the others enter to connect.
    code: String,
    /// Where the others reach this computer, e.g. 192.168.1.20.
    address: Option<String>,
    /// The host this computer works on.
    host: Option<String>,
    /// The host answered the last request.
    connected: bool,
}

impl Network {
    fn remote(&self) -> Option<Remote> {
        let inner = self.inner.lock().unwrap();
        inner.client.as_ref().map(|c| c.remote.clone())
    }

    fn status(&self) -> NetworkStatus {
        let inner = self.inner.lock().unwrap();
        NetworkStatus {
            hosting: inner.hosting.is_some(),
            code: inner.config.code.clone(),
            address: local_address(),
            host: inner.client.as_ref().map(|c| c.remote.address.clone()),
            connected: inner
                .client
                .as_ref()
                .is_some_and(|c| c.connected.load(Ordering::Relaxed)),
        }
    }

    fn save(&self, app: &AppHandle) {
        let config = self.inner.lock().unwrap().config.clone();
        if let (Some(path), Ok(json)) = (config_path(app), serde_json::to_string(&config)) {
            let _ = std::fs::write(path, json);
        }
    }
}

fn config_path(app: &AppHandle) -> Option<PathBuf> {
    Some(app.path().app_data_dir().ok()?.join("network.json"))
}

/// The address this computer has in the local network. Connecting a UDP socket sends nothing.
fn local_address() -> Option<String> {
    let socket = std::net::UdpSocket::bind("0.0.0.0:0").ok()?;
    socket.connect("192.168.0.1:9").ok()?;
    Some(socket.local_addr().ok()?.ip().to_string())
}

fn base_url(address: &str) -> String {
    let address = address
        .trim()
        .trim_start_matches("http://")
        .trim_end_matches('/');
    if address.contains(':') {
        format!("http://{address}")
    } else {
        format!("http://{address}:{PORT}")
    }
}

fn new_code() -> String {
    format!("{:08}", rand::random_range(0..100_000_000u32))
}

/// Restores hosting and the connection from the last run.
pub fn init(app: &AppHandle) {
    let config: Config = config_path(app)
        .and_then(|path| std::fs::read_to_string(path).ok())
        .and_then(|json| serde_json::from_str(&json).ok())
        .unwrap_or_default();
    let network = Network::default();
    {
        let mut inner = network.inner.lock().unwrap();
        if config.hosting {
            inner.hosting = serve(app, &config.code).ok();
        }
        if let Some(remote) = &config.host {
            inner.client = Some(follow(app, remote.clone()));
        }
        inner.config = config;
    }
    app.manage(network);
}

// The host

#[derive(Clone)]
struct Server {
    app: AppHandle,
    code: Arc<String>,
    stopped: Arc<AtomicBool>,
}

impl Server {
    fn authorize(&self, headers: &HeaderMap) -> Result<(), StatusCode> {
        let expected = format!("Bearer {}", self.code);
        let given = headers.get("authorization").and_then(|v| v.to_str().ok());
        if self.stopped.load(Ordering::Relaxed) || given != Some(expected.as_str()) {
            return Err(StatusCode::UNAUTHORIZED);
        }
        Ok(())
    }
}

fn serve(app: &AppHandle, code: &str) -> AppResult<Hosting> {
    let listener = std::net::TcpListener::bind(("0.0.0.0", PORT))
        .and_then(|l| l.set_nonblocking(true).map(|_| l))
        .map_err(|err| AppError::Invalid(format!("Port {PORT} ist nicht frei: {err}")))?;
    let stopped = Arc::new(AtomicBool::new(false));
    let router = Router::new()
        .route("/ping", get(ping))
        .route("/changes", get(changes))
        .route("/cmd/{name}", post(command))
        .with_state(Server {
            app: app.clone(),
            code: Arc::new(code.to_string()),
            stopped: Arc::clone(&stopped),
        });
    let task = async_runtime::spawn(async move {
        match tokio::net::TcpListener::from_std(listener) {
            Ok(listener) => {
                if let Err(err) = axum::serve(listener, router).await {
                    eprintln!("Network server stopped: {err}");
                }
            }
            Err(err) => eprintln!("Network server could not start: {err}"),
        }
    });
    Ok(Hosting { task, stopped })
}

async fn ping(Axum(server): Axum<Server>, headers: HeaderMap) -> Result<&'static str, StatusCode> {
    server.authorize(&headers)?;
    Ok("Turnier-TT")
}

#[derive(Deserialize)]
struct Since {
    since: u64,
}

/// Answers as soon as something changed after `since`, at the latest after 25 seconds.
async fn changes(
    Axum(server): Axum<Server>,
    headers: HeaderMap,
    Query(Since { since }): Query<Since>,
) -> Result<Json<u64>, StatusCode> {
    server.authorize(&headers)?;
    let mut changes = server.app.state::<AppState>().changes.subscribe();
    if *changes.borrow_and_update() == since {
        let _ = tokio::time::timeout(Duration::from_secs(25), changes.changed()).await;
    }
    let current = *changes.borrow();
    Ok(Json(current))
}

async fn command(
    Axum(server): Axum<Server>,
    headers: HeaderMap,
    Path(name): Path<String>,
    Json(args): Json<Value>,
) -> Result<Json<Value>, StatusCode> {
    server.authorize(&headers)?;
    let args = if args.is_null() { json!({}) } else { args };
    Ok(Json(match dispatch(&server.app, &name, args).await {
        Ok(value) => json!({ "ok": value }),
        Err(err) => json!({ "err": err }),
    }))
}

/// Runs a command the way Tauri would, with the arguments named as the frontend names them.
macro_rules! dispatch {
    ($app:ident, $name:ident, $args:ident; $($module:ident :: $command:ident ($($arg:ident : $ty:ty),*);)*) => {
        match $name {
            $(stringify!($command) => {
                #[derive(Deserialize)]
                #[serde(rename_all = "camelCase")]
                struct Args { $($arg: $ty),* }
                let Args { $($arg),* } = serde_json::from_value($args)
                    .map_err(|err| AppError::Invalid(err.to_string()))?;
                let value = commands::$module::$command($app.state(), $($arg),*).await?;
                serde_json::to_value(value).map_err(|err| AppError::Invalid(err.to_string()))
            })*
            _ => Err(AppError::Invalid(
                "Das geht nur am Hauptrechner selbst.".into(),
            )),
        }
    };
}

/// Every command but those that touch this computer's files, printers or windows:
/// backup, restore, deleting everything and the PDF for direct printing stay at the host.
async fn dispatch(app: &AppHandle, name: &str, args: Value) -> AppResult<Value> {
    use ::entity::{division, player, tournament};
    use service::{KoDrawMode, PlayerImport, Side};
    dispatch! { app, name, args;
        player::delete_player_by_id(id: i32);
        player::get_players();
        player::save_player(id: Option<i32>, player: player::Model, division_ids: Vec<i32>);
        player::import_players(rows: Vec<PlayerImport>);
        player::get_candidates(division_id: i32);
        player::enroll_players(division_id: i32, player_ids: Vec<i32>);
        player::assign_start_numbers();
        player::set_paid(player_ids: Vec<i32>, paid: bool);
        player::get_players_by_division_id(division_id: i32);
        division::create_division(division: division::Model);
        division::get_division_by_id(id: i32);
        division::get_divisions();
        division::delete_division_by_id(id: i32);
        division::create_follow_up_division(division_id: i32, consolation: bool);
        division::update_division_by_id(id: i32, division: division::Model);
        player_division::get_player_division_by_player_id(player_id: i32);
        player_division::get_player_division_by_division_id(division_id: i32);
        player_division::update_player_division(player_id: i32, division_id: i32, is_present: bool, set_position: Option<i32>);
        player_division::set_best_players(division_id: i32, count: i32);
        player_division::get_participants(division_id: i32);
        player_division::pair_players(division_id: i32, player_id: i32, partner_id: i32);
        player_division::unpair_players(division_id: i32, player_id: i32);
        group::get_groups_by_division_id(division_id: i32);
        group::get_group_by_id(id: i32);
        group::get_group_standings(group_id: i32);
        group::setup_groups(division_id: i32, group_count: u32, qualifying_places: i32);
        group::draw_groups(division_id: i32);
        group::add_player_to_group(group_id: i32, player_id: i32);
        group::remove_player_from_group(group_id: i32, player_id: i32);
        group::clear_groups(division_id: i32);
        group::delete_groups(division_id: i32);
        group::get_players_without_group(division_id: i32);
        cup::get_cup_state(division_id: i32);
        cup::draw_cup_round(division_id: i32);
        cup::delete_cup_round(division_id: i32);
        ko::get_ko_entrants(division_id: i32);
        ko::draw_ko(division_id: i32, mode: KoDrawMode);
        ko::delete_ko(division_id: i32);
        r#match::get_all_matches_not_done();
        r#match::get_all_matches_done();
        r#match::get_matches_by_division_id_not_done(division_id: i32);
        r#match::get_matches_by_division_id_done(division_id: i32);
        r#match::assign_table(match_id: i32, table: Option<String>);
        r#match::get_match(id: i32);
        r#match::get_ko_matches_by_division_id(division_id: i32);
        r#match::preview_result(match_id: i32, input: String);
        r#match::enter_result(match_id: i32, input: String);
        r#match::enter_walkover(match_id: i32, winner: Side);
        r#match::withdraw_player(division_id: i32, player_id: i32);
        r#match::mark_sheets_printed(match_ids: Vec<i32>);
        r#match::set_direct_ko(division_id: i32, player_id: i32, direct_ko: bool);
        r#match::mark_certificates_printed(division_id: i32);
        tournament::create_or_update_tournament(tournament: tournament::Model);
        tournament::get_tournament();
    }
}

// A connected computer

/// Sends the command to the host if this computer is connected, else runs it here.
pub fn forward(invoke: Invoke, run_here: &impl Fn(Invoke) -> bool) -> bool {
    let command = invoke.message.command();
    if LOCAL.contains(&command) {
        return run_here(invoke);
    }
    let remote = match invoke.message.webview_ref().try_state::<Network>() {
        Some(network) => network.remote(),
        None => None,
    };
    let Some(remote) = remote else {
        return run_here(invoke);
    };
    let url = format!("{}/cmd/{command}", base_url(&remote.address));
    let args = match invoke.message.payload() {
        InvokeBody::Json(args) => args.clone(),
        InvokeBody::Raw(_) => Value::Null,
    };
    invoke.resolver.respond_async(async move {
        let reply: Value = request(HTTP.post(&url).json(&args), &remote).await?;
        match reply {
            Value::Object(mut reply) => match reply.remove("err") {
                Some(err) => Err(InvokeError(err)),
                None => Ok(reply.remove("ok").unwrap_or(Value::Null)),
            },
            _ => Err(InvokeError::from(AppError::Invalid(
                "Unerwartete Antwort vom Hauptrechner".into(),
            ))),
        }
    });
    true
}

async fn request<T: serde::de::DeserializeOwned>(
    request: reqwest::RequestBuilder,
    remote: &Remote,
) -> Result<T, AppError> {
    let unreachable = |err: reqwest::Error| {
        AppError::Invalid(format!(
            "Der Hauptrechner {} antwortet nicht ({err}).",
            remote.address
        ))
    };
    let response = request
        .bearer_auth(&remote.code)
        .timeout(Duration::from_secs(40))
        .send()
        .await
        .map_err(unreachable)?;
    if response.status() == reqwest::StatusCode::UNAUTHORIZED {
        return Err(AppError::Invalid(
            "Der Hauptrechner nimmt diesen Code nicht an.".into(),
        ));
    }
    response
        .error_for_status()
        .map_err(unreachable)?
        .json()
        .await
        .map_err(unreachable)
}

/// Waits for the host's changes and reloads this computer's windows on each one.
fn follow(app: &AppHandle, remote: Remote) -> Client {
    let connected = Arc::new(AtomicBool::new(false));
    let stop = Arc::new(AtomicBool::new(false));
    let client = Client {
        remote: remote.clone(),
        connected: Arc::clone(&connected),
        stop: Arc::clone(&stop),
    };
    let app = app.clone();
    async_runtime::spawn(async move {
        let url = format!("{}/changes?since=", base_url(&remote.address));
        let mut seen = None;
        while !stop.load(Ordering::Relaxed) {
            let since = seen.unwrap_or(u64::MAX);
            match request::<u64>(HTTP.get(format!("{url}{since}")), &remote).await {
                Ok(current) => {
                    let was_connected = connected.swap(true, Ordering::Relaxed);
                    if Some(current) != seen || !was_connected {
                        seen = Some(current);
                        let _ = Changed.emit(&app);
                    }
                }
                Err(err) => {
                    eprintln!("{err}");
                    if connected.swap(false, Ordering::Relaxed) {
                        let _ = Changed.emit(&app);
                    }
                    tokio::time::sleep(Duration::from_secs(2)).await;
                }
            }
        }
    });
    client
}

// Commands

#[tauri::command]
pub async fn get_network(network: State<'_, Network>) -> AppResult<NetworkStatus> {
    Ok(network.status())
}

/// Lets other computers connect to this one, or stops that.
#[tauri::command]
pub async fn set_hosting(
    app: AppHandle,
    network: State<'_, Network>,
    hosting: bool,
) -> AppResult<NetworkStatus> {
    {
        let mut inner = network.inner.lock().unwrap();
        if let Some(old) = inner.hosting.take() {
            old.stopped.store(true, Ordering::Relaxed);
            old.task.abort();
        }
        if inner.config.code.is_empty() {
            inner.config.code = new_code();
        }
        if hosting {
            inner.hosting = Some(serve(&app, &inner.config.code)?);
        }
        inner.config.hosting = hosting;
    }
    network.save(&app);
    Ok(network.status())
}

/// Works on the host's tournament from now on, if it accepts the code.
#[tauri::command]
pub async fn connect_host(
    app: AppHandle,
    network: State<'_, Network>,
    address: String,
    code: String,
) -> AppResult<NetworkStatus> {
    let remote = Remote {
        address: address.trim().to_string(),
        code: code.trim().to_string(),
    };
    let url = format!("{}/ping", base_url(&remote.address));
    let reply = HTTP
        .get(&url)
        .bearer_auth(&remote.code)
        .timeout(Duration::from_secs(5));
    let response = reply.send().await.map_err(|err| {
        AppError::Invalid(format!("{} ist nicht erreichbar ({err}).", remote.address))
    })?;
    if !response.status().is_success() {
        return Err(AppError::Invalid(
            "Der Hauptrechner nimmt diesen Code nicht an.".into(),
        ));
    }
    {
        let mut inner = network.inner.lock().unwrap();
        if let Some(old) = inner.client.take() {
            old.stop.store(true, Ordering::Relaxed);
        }
        inner.client = Some(follow(&app, remote.clone()));
        inner.config.host = Some(remote);
    }
    network.save(&app);
    Ok(network.status())
}

/// Works on this computer's own tournament again.
#[tauri::command]
pub async fn disconnect_host(
    app: AppHandle,
    network: State<'_, Network>,
) -> AppResult<NetworkStatus> {
    {
        let mut inner = network.inner.lock().unwrap();
        if let Some(old) = inner.client.take() {
            old.stop.store(true, Ordering::Relaxed);
        }
        inner.config.host = None;
    }
    network.save(&app);
    let _ = Changed.emit(&app);
    Ok(network.status())
}
