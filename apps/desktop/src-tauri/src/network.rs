//! Several computers run one tournament over the local network. The host keeps the database
//! and answers over HTTPS; a connected computer forwards every command to it and reloads
//! whenever the host reports a change.
//!
//! The host's certificate is its own. A connected computer trusts the certificate it saw when
//! it connected and no other afterwards, and both show its fingerprint to compare. The code
//! travels encrypted only; five wrong codes from one address lock that address out for a minute.

use crate::app_state::{AppState, Changed};
use crate::commands;
use crate::discovery::{self, Greeting, LocalNetwork};
use crate::error::{AppError, AppResult};
use axum::extract::connect_info::Connected;
use axum::extract::{ConnectInfo, Path, Query, State as Axum};
use axum::http::{HeaderMap, StatusCode};
use axum::routing::{get, post};
use axum::serve::{IncomingStream, Listener};
use axum::{Json, Router};
use rustls::client::danger::{HandshakeSignatureValid, ServerCertVerified, ServerCertVerifier};
use rustls::crypto::CryptoProvider;
use rustls::pki_types::{CertificateDer, PrivateKeyDer, ServerName, UnixTime};
use rustls::{DigitallySignedStruct, SignatureScheme};
use serde::{Deserialize, Serialize};
use serde_json::{Value, json};
use sha2::{Digest, Sha256};
use std::collections::HashMap;
use std::future::Future;
use std::net::{IpAddr, SocketAddr};
use std::path::PathBuf;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex};
use std::time::{Duration, Instant};
use tauri::async_runtime::{self, JoinHandle};
use tauri::ipc::{Invoke, InvokeBody, InvokeError};
use tauri::{AppHandle, Manager, State};
use tauri_specta::Event;
use tokio::net::{TcpListener, TcpStream, UdpSocket};
use tokio::sync::{OnceCell, mpsc, watch};
use tokio_rustls::TlsAcceptor;
use tokio_rustls::server::TlsStream;
use uuid::Uuid;

pub const PORT: u16 = 7373;
const ATTEMPTS: u32 = 5;
const LOCKOUT: Duration = Duration::from_secs(60);
/// Stands for the live sync key, which never leaves the host.
const HIDDEN_KEY: &str = "••••••••";

/// What a connected computer still does itself: its windows, these settings
/// and what is the same everywhere.
/// Printing without a dialog happens at the host, where the printer is set up.
const LOCAL: &[&str] = &[
    "close_splashscreen",
    "create_window",
    "get_monitors",
    "identify_monitors",
    "get_open_displays",
    "open_display",
    "close_display",
    "get_network",
    "set_hosting",
    "find_hosts",
    "connect_host",
    "disconnect_host",
    "forget_last_host",
    "get_sheet_templates",
    "get_downloaded_voice",
    "install_voice",
    "cancel_voice",
    "remove_voice",
    "speak",
    "check_update",
    "get_update_download",
    "download_update",
    "cancel_update",
    "install_update",
];

/// Besides `get_…`, these change nothing, so running them twice does no harm.
const READS: &[&str] = &[
    "export_clicktt",
    "preview_result",
    "report_url",
    "roster_size",
    "search_roster",
    "test_connection",
];
/// Names a change, so the host runs it once however often it arrives.
const CHANGE_ID: &str = "x-change-id";
/// Longer than the host holds back an answer when nothing changes.
const TIMEOUT: Duration = Duration::from_secs(40);
/// How long a connected computer keeps asking after a change whose answer got lost.
const ASK_AGAIN: Duration = Duration::from_secs(10);
/// How long saving the same thing again still counts as the same change.
const SAME_CHANGE: Duration = Duration::from_secs(120);

#[derive(Serialize, Deserialize, Default, Clone)]
#[serde(default)]
struct Config {
    hosting: bool,
    code: String,
    /// The host's certificate and key, made once.
    cert: Vec<u8>,
    key: Vec<u8>,
    host: Option<Remote>,
    /// The host before that, to connect to it again.
    last_host: Option<Remote>,
}

#[derive(Serialize, Deserialize, Clone)]
struct Remote {
    address: String,
    code: String,
    /// Fingerprint of the host's certificate, seen when connecting.
    #[serde(default)]
    pin: String,
}

struct Client {
    remote: Remote,
    http: reqwest::Client,
    connected: Arc<AtomicBool>,
    stop: Arc<AtomicBool>,
}

struct Hosting {
    tasks: Vec<JoinHandle<()>>,
    stopped: watch::Sender<bool>,
}

/// The host switched the network mode off: this computer works on its own data again.
#[derive(Serialize, Clone, specta::Type, tauri_specta::Event)]
pub struct HostStopped {
    pub host: String,
}

#[derive(Default)]
pub struct Network {
    inner: Mutex<Inner>,
    unanswered: Arc<Unanswered>,
}

#[derive(Default)]
struct Inner {
    config: Config,
    hosting: Option<Hosting>,
    client: Option<Client>,
}

#[derive(Serialize, specta::Type)]
pub struct LastHost {
    address: String,
    code: String,
}

/// A computer in the local network that others may connect to.
#[derive(Serialize, specta::Type)]
pub struct FoundHost {
    address: String,
    tournament: String,
    /// What the host shows as well, to compare before giving it the code.
    fingerprint: String,
    /// The whole fingerprint, for `connect_host`.
    pin: String,
    /// The host this computer was connected to before.
    is_last: bool,
}

#[derive(Serialize, specta::Type)]
pub struct NetworkStatus {
    hosting: bool,
    code: String,
    /// Where the others reach this computer, e.g. 192.168.1.20.
    address: Option<String>,
    host: Option<String>,
    /// Where this computer was connected before.
    last_host: Option<LastHost>,
    /// The host answered the last request.
    connected: bool,
    /// The start of the certificate's fingerprint, the same on host and connected computer.
    fingerprint: Option<String>,
}

impl Network {
    fn remote(&self) -> Option<(Remote, reqwest::Client)> {
        let inner = self.inner.lock().unwrap();
        inner
            .client
            .as_ref()
            .map(|c| (c.remote.clone(), c.http.clone()))
    }

    fn status(&self) -> NetworkStatus {
        let inner = self.inner.lock().unwrap();
        let fingerprint = match (&inner.client, &inner.hosting) {
            (Some(client), _) => Some(short(&client.remote.pin)),
            (None, Some(_)) => Some(short(&fingerprint(&inner.config.cert))),
            (None, None) => None,
        };
        NetworkStatus {
            hosting: inner.hosting.is_some(),
            code: inner.config.code.clone(),
            address: local_address(),
            host: inner.client.as_ref().map(|c| c.remote.address.clone()),
            last_host: inner.config.last_host.as_ref().map(|r| LastHost {
                address: r.address.clone(),
                code: r.code.clone(),
            }),
            connected: inner
                .client
                .as_ref()
                .is_some_and(|c| c.connected.load(Ordering::Relaxed)),
            fingerprint,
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
    Some(crate::data_dir(app).join("network.json"))
}

/// The address this computer has in the local network. Connecting a UDP socket sends nothing.
fn local_address() -> Option<String> {
    let socket = std::net::UdpSocket::bind("0.0.0.0:0").ok()?;
    match socket.connect("192.168.0.1:9") {
        Ok(()) => Some(socket.local_addr().ok()?.ip().to_string()),
        // Two computers on one cable have no router.
        Err(_) => Some(local_networks().first()?.own.to_string()),
    }
}

/// The Wi-Fi, the cable and whatever else this computer is connected to.
fn local_networks() -> Vec<LocalNetwork> {
    let all = if_addrs::get_if_addrs().unwrap_or_default();
    all.into_iter()
        .filter(|i| i.is_oper_up() && !i.is_loopback() && is_local(i.ip()))
        .filter_map(|interface| match interface.addr {
            if_addrs::IfAddr::V4(v4) => Some(LocalNetwork {
                own: v4.ip,
                everyone: v4.broadcast?,
            }),
            if_addrs::IfAddr::V6(_) => None,
        })
        .collect()
}

fn base_url(address: &str) -> String {
    let address = address
        .trim()
        .trim_start_matches("https://")
        .trim_start_matches("http://")
        .trim_end_matches('/');
    if address.contains(':') {
        format!("https://{address}")
    } else {
        format!("https://{address}:{PORT}")
    }
}

fn new_code() -> String {
    format!("{:08}", rand::random_range(0..100_000_000u32))
}

fn fingerprint(der: &[u8]) -> String {
    Sha256::digest(der)
        .iter()
        .map(|b| format!("{b:02X}"))
        .collect()
}

/// The first 16 characters in groups of four, short enough to compare by eye.
fn short(fingerprint: &str) -> String {
    let start: Vec<char> = fingerprint.chars().take(16).collect();
    start
        .chunks(4)
        .map(|c| c.iter().collect::<String>())
        .collect::<Vec<_>>()
        .join(" ")
}

/// Only computers of a local network may connect, never one from the internet.
pub fn is_local(ip: IpAddr) -> bool {
    match ip {
        IpAddr::V4(ip) => ip.is_private() || ip.is_loopback() || ip.is_link_local(),
        IpAddr::V6(ip) => match ip.to_ipv4_mapped() {
            Some(ip) => ip.is_private() || ip.is_loopback() || ip.is_link_local(),
            None => ip.is_loopback() || ip.is_unicast_link_local() || ip.is_unique_local(),
        },
    }
}

fn provider() -> Arc<CryptoProvider> {
    Arc::new(rustls::crypto::aws_lc_rs::default_provider())
}

fn tls_error(err: impl std::fmt::Display) -> AppError {
    AppError::Invalid(format!("Verschlüsselung: {err}"))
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
            inner.hosting = serve(app, &config).ok();
        }
        if let Some(remote) = config.host.clone().filter(|r| !r.pin.is_empty()) {
            inner.client = follow(app, remote).ok();
        }
        inner.config = config;
    }
    app.manage(network);
}

/// Before the app starts itself again: the new process needs the port while this one may still be ending. The other
/// computers are not told, so they wait for it to come back.
pub async fn free_port(app: &AppHandle) {
    let hosting = app.state::<Network>().inner.lock().unwrap().hosting.take();
    for task in hosting.into_iter().flat_map(|hosting| hosting.tasks) {
        task.abort();
        let _ = task.await;
    }
}

// The host

#[derive(Clone)]
struct Server {
    app: AppHandle,
    code: Arc<String>,
    stopped: watch::Receiver<bool>,
    lockout: Arc<Lockout>,
    answers: Arc<Answers>,
}

/// The answers to the last changes, for a computer that asks again because its answer got lost.
#[derive(Default)]
struct Answers(Mutex<HashMap<String, Answer>>);

/// When its change first arrived, and what came of it.
type Answer = (Instant, Arc<OnceCell<Value>>);

impl Answers {
    /// Runs the change `id` on the first call; later ones wait for the same answer. It finishes
    /// even if the caller's connection breaks meanwhile. None if it panicked.
    async fn once(
        &self,
        id: &str,
        run: impl Future<Output = Value> + Send + 'static,
    ) -> Option<Value> {
        let answer = {
            let mut answers = self.0.lock().unwrap();
            // Longer than the same change can still arrive, with its last request waiting for an answer.
            answers.retain(|_, (since, _)| since.elapsed() < 2 * SAME_CHANGE);
            let (_, answer) = answers
                .entry(id.to_owned())
                .or_insert_with(|| (Instant::now(), Arc::default()));
            Arc::clone(answer)
        };
        tokio::spawn(async move { answer.get_or_init(|| run).await.clone() })
            .await
            .ok()
    }
}

impl Server {
    fn authorize(&self, peer: &Peer, headers: &HeaderMap) -> Result<(), StatusCode> {
        let expected = format!("Bearer {}", self.code);
        let given = headers.get("authorization").and_then(|v| v.to_str().ok());
        if *self.stopped.borrow() {
            return Err(StatusCode::GONE);
        }
        self.lockout
            .admit(peer.0.ip(), given == Some(expected.as_str()))
    }
}

/// Wrong codes per address: after five, one more try per minute.
#[derive(Default)]
struct Lockout(Mutex<HashMap<IpAddr, (u32, Instant)>>);

impl Lockout {
    fn admit(&self, ip: IpAddr, right_code: bool) -> Result<(), StatusCode> {
        let mut failures = self.0.lock().unwrap();
        if let Some((count, last)) = failures.get(&ip)
            && *count >= ATTEMPTS
            && last.elapsed() < LOCKOUT
        {
            return Err(StatusCode::TOO_MANY_REQUESTS);
        }
        if !right_code {
            let count = failures.get(&ip).map_or(0, |f| f.0);
            failures.insert(ip, (count + 1, Instant::now()));
            return Err(StatusCode::UNAUTHORIZED);
        }
        failures.remove(&ip);
        Ok(())
    }
}

#[derive(Clone)]
struct Peer(SocketAddr);

/// Hands axum the connections whose TLS handshake is done.
struct TlsListener {
    connections: mpsc::Receiver<(TlsStream<TcpStream>, SocketAddr)>,
    local: SocketAddr,
}

impl Listener for TlsListener {
    type Io = TlsStream<TcpStream>;
    type Addr = SocketAddr;

    async fn accept(&mut self) -> (Self::Io, Self::Addr) {
        match self.connections.recv().await {
            Some(connection) => connection,
            None => std::future::pending().await,
        }
    }

    fn local_addr(&self) -> std::io::Result<Self::Addr> {
        Ok(self.local)
    }
}

impl Connected<IncomingStream<'_, TlsListener>> for Peer {
    fn connect_info(stream: IncomingStream<'_, TlsListener>) -> Self {
        Peer(*stream.remote_addr())
    }
}

/// Makes the host's certificate the first time it hosts.
fn ensure_certificate(config: &mut Config) -> AppResult<()> {
    if config.cert.is_empty() || config.key.is_empty() {
        let made = rcgen::generate_simple_self_signed(vec!["turnier-tt".to_string()])
            .map_err(tls_error)?;
        config.cert = made.cert.der().to_vec();
        config.key = made.signing_key.serialize_der();
    }
    Ok(())
}

fn serve(app: &AppHandle, config: &Config) -> AppResult<Hosting> {
    let tls = rustls::ServerConfig::builder_with_provider(provider())
        .with_safe_default_protocol_versions()
        .map_err(tls_error)?
        .with_no_client_auth()
        .with_single_cert(
            vec![CertificateDer::from(config.cert.clone())],
            PrivateKeyDer::Pkcs8(config.key.clone().into()),
        )
        .map_err(tls_error)?;
    let acceptor = TlsAcceptor::from(Arc::new(tls));

    let tcp = std::net::TcpListener::bind(("0.0.0.0", PORT))
        .and_then(|l| l.set_nonblocking(true).map(|_| l))
        .map_err(|err| AppError::Invalid(format!("Port {PORT} ist nicht frei: {err}")))?;
    let local = tcp.local_addr().map_err(tls_error)?;
    let (sender, connections) = mpsc::channel(16);

    let accepting = async_runtime::spawn(async move {
        let Ok(tcp) = TcpListener::from_std(tcp) else {
            return;
        };
        loop {
            let Ok((stream, peer)) = tcp.accept().await else {
                tokio::time::sleep(Duration::from_millis(100)).await;
                continue;
            };
            if !is_local(peer.ip()) {
                continue;
            }
            let (acceptor, sender) = (acceptor.clone(), sender.clone());
            async_runtime::spawn(async move {
                let handshake =
                    tokio::time::timeout(Duration::from_secs(10), acceptor.accept(stream));
                if let Ok(Ok(stream)) = handshake.await {
                    let _ = sender.send((stream, peer)).await;
                }
            });
        }
    });

    let (stopped, stop_signal) = watch::channel(false);
    let router = Router::new()
        .route("/ping", get(ping))
        .route("/changes", get(changes))
        .route("/cmd/{name}", post(command))
        .with_state(Server {
            app: app.clone(),
            code: Arc::new(config.code.clone()),
            stopped: stop_signal,
            lockout: Arc::default(),
            answers: Arc::default(),
        });
    let serving = async_runtime::spawn(async move {
        let listener = TlsListener { connections, local };
        let service = router.into_make_service_with_connect_info::<Peer>();
        if let Err(err) = axum::serve(listener, service).await {
            eprintln!("Network server stopped: {err}");
        }
    });
    let mut tasks = vec![accepting, serving];
    // Without it the others can still type the address.
    match std::net::UdpSocket::bind(("0.0.0.0", PORT))
        .and_then(|s| s.set_nonblocking(true).map(|()| s))
    {
        Ok(socket) => tasks.push(greet(app.clone(), socket, fingerprint(&config.cert))),
        Err(err) => eprintln!("Other computers cannot find this one: {err}"),
    }
    Ok(Hosting { tasks, stopped })
}

/// Tells computers that look for a host about this one.
fn greet(app: AppHandle, socket: std::net::UdpSocket, pin: String) -> JoinHandle<()> {
    async_runtime::spawn(async move {
        let Ok(socket) = UdpSocket::from_std(socket) else {
            return;
        };
        discovery::answer(socket, || async {
            let state = app.state::<AppState>();
            let tournament = service::TournamentService::get_tournament(&state.db).await;
            let name = tournament.ok().flatten().map(|t| t.name);
            Greeting::new(&name.unwrap_or_default(), pin.clone())
        })
        .await;
    })
}

async fn ping(
    Axum(server): Axum<Server>,
    ConnectInfo(peer): ConnectInfo<Peer>,
    headers: HeaderMap,
) -> Result<Json<&'static str>, StatusCode> {
    server.authorize(&peer, &headers)?;
    Ok(Json("Turnier-TT"))
}

#[derive(Deserialize)]
struct Since {
    since: u64,
}

/// Not when `free_port` drops the sender: a computer that is told the network mode is over stops following this one.
async fn switched_off(stopped: &mut watch::Receiver<bool>) {
    if stopped.wait_for(|stopped| *stopped).await.is_err() {
        std::future::pending::<()>().await;
    }
}

/// Answers as soon as something changed after `since`, at the latest after 25 seconds.
async fn changes(
    Axum(server): Axum<Server>,
    ConnectInfo(peer): ConnectInfo<Peer>,
    headers: HeaderMap,
    Query(Since { since }): Query<Since>,
) -> Result<Json<u64>, StatusCode> {
    server.authorize(&peer, &headers)?;
    let mut changes = server.app.state::<AppState>().changes.subscribe();
    let mut stopped = server.stopped.clone();
    if *changes.borrow_and_update() == since {
        tokio::select! {
            _ = changes.changed() => {}
            () = switched_off(&mut stopped) => return Err(StatusCode::GONE),
            _ = tokio::time::sleep(Duration::from_secs(25)) => {}
        }
    }
    let current = *changes.borrow();
    Ok(Json(current))
}

async fn command(
    Axum(server): Axum<Server>,
    ConnectInfo(peer): ConnectInfo<Peer>,
    headers: HeaderMap,
    Path(name): Path<String>,
    Json(args): Json<Value>,
) -> Result<Json<Value>, StatusCode> {
    server.authorize(&peer, &headers)?;
    let args = if args.is_null() { json!({}) } else { args };
    let app = server.app.clone();
    let run = async move {
        match dispatch(&app, &name, args).await {
            Ok(value) => json!({ "ok": value }),
            Err(err) => json!({ "err": err }),
        }
    };
    match headers.get(CHANGE_ID).and_then(|id| id.to_str().ok()) {
        Some(id) => server.answers.once(id, run).await.map(Json),
        None => Some(Json(run.await)),
    }
    .ok_or(StatusCode::INTERNAL_SERVER_ERROR)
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

fn to_value(value: impl Serialize) -> AppResult<Value> {
    serde_json::to_value(value).map_err(|err| AppError::Invalid(err.to_string()))
}

/// The live sync key stays at the host: others see a placeholder, and saving the placeholder keeps it.
fn hide_key(mut tournament: ::entity::tournament::Model) -> ::entity::tournament::Model {
    if !tournament.sync_token.is_empty() {
        tournament.sync_token = HIDDEN_KEY.into();
    }
    tournament
}

/// Every command but those that touch this computer's files or windows:
/// backup, restore and deleting everything stay at the host.
async fn dispatch(app: &AppHandle, name: &str, args: Value) -> AppResult<Value> {
    use ::entity::{division, player, tournament};
    use service::{KoDrawMode, KoSlot, PlayerImport, Side};
    match name {
        "get_tournament" => {
            let tournament = commands::tournament::get_tournament(app.state()).await?;
            return to_value(hide_key(tournament));
        }
        "change_tournament" => {
            #[derive(Deserialize)]
            struct Args {
                uuid: Uuid,
                change: commands::tournament::TournamentChange,
            }
            let Args { uuid, mut change } =
                serde_json::from_value(args).map_err(|err| AppError::Invalid(err.to_string()))?;
            change.sync_token = change.sync_token.filter(|key| key != HIDDEN_KEY);
            let mut changed =
                commands::tournament::change_tournament(app.state(), uuid, change).await?;
            changed.tournament = hide_key(changed.tournament);
            return to_value(changed);
        }
        "test_connection" => {
            #[derive(Deserialize)]
            #[serde(rename_all = "camelCase")]
            struct Args {
                live_url: String,
                sync_token: String,
            }
            let Args {
                live_url,
                mut sync_token,
            } = serde_json::from_value(args).map_err(|err| AppError::Invalid(err.to_string()))?;
            if sync_token == HIDDEN_KEY {
                let saved = commands::tournament::get_tournament(app.state()).await?;
                let asked = tournament::Model {
                    live_url: live_url.clone(),
                    ..saved.clone()
                };
                // The key goes to the server it was entered for, not to any address a guest names.
                let same =
                    crate::sync::live_base(Some(&asked)) == crate::sync::live_base(Some(&saved));
                sync_token = if same {
                    saved.sync_token
                } else {
                    String::new()
                };
            }
            return to_value(
                commands::tournament::test_connection(app.state(), live_url, sync_token).await?,
            );
        }
        _ => {}
    }
    dispatch! { app, name, args;
        tournament::report_url();
        tournament::get_live_problem();
        player::delete_player_by_id(id: i32);
        player::get_players();
        player::save_player(id: Option<i32>, player: player::Model, division_ids: Vec<i32>);
        player::import_players(rows: Vec<PlayerImport>);
        player::import_roster(rows: Vec<::entity::roster::Model>);
        player::roster_size();
        player::search_roster(query: String);
        player::import_clicktt(file: Vec<u8>);
        player::export_clicktt(only_singles: bool);
        player::leave_division(player_id: i32, division_id: i32);
        team::get_teams(division_id: i32);
        team::save_team(division_id: i32, id: Option<i32>, name: String, club: Option<String>, player_ids: Vec<i32>);
        team::get_team_match(match_id: i32);
        team::set_team_lineup(match_id: i32, side: i32, lineup: service::team::Lineup);
        team::enter_team_game(match_id: i32, number: i32, input: String);
        team::clear_team_game(match_id: i32, number: i32);
        team::get_team_balances(division_id: i32);
        player::get_candidates(division_id: i32);
        player::enroll_players(division_id: i32, player_ids: Vec<i32>);
        player::assign_start_numbers();
        player::clear_start_numbers();
        player::set_paid(player_ids: Vec<i32>, paid: bool);
        player::set_late(player_id: i32, late: bool);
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
        ko::get_ko_editing(division_id: i32);
        ko::place_ko_player(division_id: i32, player_id: i32, target: Option<KoSlot>);
        hall::get_hall_tables();
        hall::set_table_locked(number: i32, locked: bool);
        hall::arrange_tables(positions: Vec<service::TablePosition>);
        hall::move_table(table: service::TablePosition, shown: Vec<service::TablePosition>);
        r#match::get_all_matches_not_done();
        r#match::get_all_matches_done();
        r#match::get_matches_by_division_id_not_done(division_id: i32);
        r#match::get_matches_by_division_id_done(division_id: i32);
        r#match::assign_table(match_id: i32, table: Option<String>);
        r#match::plan_matches(slots: Vec<service::r#match::PlanSlot>);
        r#match::get_plan_rows();
        r#match::add_plan_row(at: String);
        r#match::clear_plan(match_ids: Vec<i32>, rows: Vec<String>);
        r#match::get_match(id: i32);
        r#match::get_ko_matches_by_division_id(division_id: i32);
        r#match::preview_result(match_id: i32, input: String);
        r#match::enter_result(match_id: i32, input: String);
        r#match::enter_walkover(match_id: i32, winner: Side);
        r#match::withdraw_player(division_id: i32, player_id: i32);
        r#match::mark_sheets_printed(match_ids: Vec<i32>);
        r#match::set_direct_ko(division_id: i32, player_id: i32, direct_ko: bool);
        print::get_printers();
        print::print_match_sheet(id: i32, printer: String);
        print::print_test_sheet(printer: String);
        print::get_score_sheets(match_ids: Vec<i32>, size: printing::SheetSize);
    }
}

// A connected computer

/// Trusts the host's certificate by its fingerprint: on connecting any, afterwards only that one.
#[derive(Debug)]
struct Pinned {
    pin: Option<String>,
    seen: Arc<Mutex<Option<String>>>,
    provider: Arc<CryptoProvider>,
}

impl ServerCertVerifier for Pinned {
    fn verify_server_cert(
        &self,
        end_entity: &CertificateDer<'_>,
        _intermediates: &[CertificateDer<'_>],
        _server_name: &ServerName<'_>,
        _ocsp_response: &[u8],
        _now: UnixTime,
    ) -> Result<ServerCertVerified, rustls::Error> {
        let seen = fingerprint(end_entity);
        *self.seen.lock().unwrap() = Some(seen.clone());
        if self.pin.as_ref().is_some_and(|pin| *pin != seen) {
            return Err(rustls::Error::General(
                "Der Hauptrechner hat ein anderes Zertifikat als beim Verbinden".into(),
            ));
        }
        Ok(ServerCertVerified::assertion())
    }

    fn verify_tls12_signature(
        &self,
        message: &[u8],
        cert: &CertificateDer<'_>,
        dss: &DigitallySignedStruct,
    ) -> Result<HandshakeSignatureValid, rustls::Error> {
        rustls::crypto::verify_tls12_signature(
            message,
            cert,
            dss,
            &self.provider.signature_verification_algorithms,
        )
    }

    fn verify_tls13_signature(
        &self,
        message: &[u8],
        cert: &CertificateDer<'_>,
        dss: &DigitallySignedStruct,
    ) -> Result<HandshakeSignatureValid, rustls::Error> {
        rustls::crypto::verify_tls13_signature(
            message,
            cert,
            dss,
            &self.provider.signature_verification_algorithms,
        )
    }

    fn supported_verify_schemes(&self) -> Vec<SignatureScheme> {
        self.provider
            .signature_verification_algorithms
            .supported_schemes()
    }
}

fn http_client(
    pin: Option<String>,
    seen: Arc<Mutex<Option<String>>>,
) -> AppResult<reqwest::Client> {
    let provider = provider();
    let verifier = Pinned {
        pin,
        seen,
        provider: Arc::clone(&provider),
    };
    let tls = rustls::ClientConfig::builder_with_provider(provider)
        .with_safe_default_protocol_versions()
        .map_err(tls_error)?
        .dangerous()
        .with_custom_certificate_verifier(Arc::new(verifier))
        .with_no_client_auth();
    reqwest::Client::builder()
        .tls_backend_preconfigured(tls)
        .connect_timeout(Duration::from_secs(5))
        .build()
        .map_err(tls_error)
}

/// The last thing this computer wanted to create without learning whether it worked. Saving it
/// again then does not create it twice.
#[derive(Default)]
struct Unanswered(Mutex<Option<Change>>);

#[derive(Clone)]
struct Change {
    id: String,
    /// When it was first sent. The host forgets it some time after that.
    since: Instant,
    command: String,
    args: Value,
}

impl Unanswered {
    fn change(&self, command: &str, args: &Value) -> Change {
        let last = self.0.lock().unwrap();
        match &*last {
            Some(change)
                if change.since.elapsed() < SAME_CHANGE
                    && change.command == command
                    && change.args == *args =>
            {
                change.clone()
            }
            _ => Change {
                id: Uuid::new_v4().to_string(),
                since: Instant::now(),
                command: command.to_owned(),
                args: args.clone(),
            },
        }
    }

    fn lost(&self, change: Change) {
        // Only what creates something: setting a value again has to run again, someone else may have
        // changed it since.
        let creates = match change.command.as_str() {
            "save_player" | "save_team" => change.args["id"].is_null(),
            "create_division" | "create_follow_up_division" | "import_players" => true,
            _ => false,
        };
        if creates {
            *self.0.lock().unwrap() = Some(change);
        }
    }

    /// Any change that got through ends it: it may have deleted what the lost one created.
    fn answered(&self) {
        *self.0.lock().unwrap() = None;
    }
}

/// Sends a change, and asks again for a while if the answer gets lost on the way.
async fn send_change(
    http: &reqwest::Client,
    url: &str,
    remote: &Remote,
    change: Change,
    unanswered: &Unanswered,
) -> AppResult<Value> {
    let mut timeout = TIMEOUT;
    let mut lost_at: Option<Instant> = None;
    loop {
        let post = http
            .post(url)
            .header(CHANGE_ID, &change.id)
            .json(&change.args);
        let failure = match send(post, remote, timeout).await {
            Ok(reply) => {
                unanswered.answered();
                return Ok(reply);
            }
            Err(failure) => failure,
        };
        match (failure, lost_at) {
            (Failure::Lost(_), None) => lost_at = Some(Instant::now()),
            (Failure::NotSent(error), None) => return Err(error),
            (Failure::Refused(error), _) => {
                if lost_at.is_some() {
                    unanswered.lost(change);
                }
                return Err(error);
            }
            _ => {}
        }
        if lost_at.is_some_and(|lost_at| lost_at.elapsed() > ASK_AGAIN) {
            unanswered.lost(change);
            return Err(AppError::Invalid(format!(
                "Der Hauptrechner {} antwortet nicht. Vielleicht ist die Änderung trotzdem gespeichert: \
                 Sieh nach, bevor du sie noch einmal machst.",
                remote.address
            )));
        }
        // The host runs it already or has the answer, so asking again takes no long wait.
        timeout = ASK_AGAIN;
        tokio::time::sleep(Duration::from_millis(500)).await;
    }
}

/// Sends the command to the host if this computer is connected, else runs it here.
pub fn forward(invoke: Invoke, run_here: &impl Fn(Invoke) -> bool) -> bool {
    let command = invoke.message.command();
    if LOCAL.contains(&command) {
        return run_here(invoke);
    }
    let remote = match invoke.message.webview_ref().try_state::<Network>() {
        Some(network) => network
            .remote()
            .map(|(remote, http)| (remote, http, Arc::clone(&network.unanswered))),
        None => None,
    };
    let Some((remote, http, unanswered)) = remote else {
        return run_here(invoke);
    };
    let change = !command.starts_with("get_") && !READS.contains(&command);
    let url = format!("{}/cmd/{command}", base_url(&remote.address));
    let args = match invoke.message.payload() {
        InvokeBody::Json(args) => args.clone(),
        InvokeBody::Raw(_) => Value::Null,
    };
    let change = change.then(|| unanswered.change(command, &args));
    invoke.resolver.respond_async(async move {
        let reply = match change {
            Some(change) => send_change(&http, &url, &remote, change, &unanswered).await?,
            None => request(http.post(&url).json(&args), &remote).await?,
        };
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

/// Why there is no answer.
enum Failure {
    /// There was no connection, so the host cannot have got the request.
    NotSent(AppError),
    /// The host may have got the request and only its answer is missing.
    Lost(AppError),
    /// The host answered, but did not run it.
    Refused(AppError),
}

impl From<Failure> for AppError {
    fn from(failure: Failure) -> Self {
        match failure {
            Failure::NotSent(error) | Failure::Lost(error) | Failure::Refused(error) => error,
        }
    }
}

async fn request<T: serde::de::DeserializeOwned>(
    request: reqwest::RequestBuilder,
    remote: &Remote,
) -> AppResult<T> {
    Ok(send(request, remote, TIMEOUT).await?)
}

async fn send<T: serde::de::DeserializeOwned>(
    request: reqwest::RequestBuilder,
    remote: &Remote,
    timeout: Duration,
) -> Result<T, Failure> {
    let unreachable = |err: reqwest::Error| {
        // The innermost cause says what went wrong, e.g. "Connection refused".
        let mut cause: &dyn std::error::Error = &err;
        while let Some(source) = cause.source() {
            cause = source;
        }
        let error = AppError::Invalid(format!(
            "Der Hauptrechner {} antwortet nicht ({cause}).",
            remote.address
        ));
        if err.is_connect() {
            Failure::NotSent(error)
        } else if err.is_status() {
            Failure::Refused(error)
        } else {
            Failure::Lost(error)
        }
    };
    let response = request
        .bearer_auth(&remote.code)
        .timeout(timeout)
        .send()
        .await
        .map_err(unreachable)?;
    let refused = match response.status() {
        reqwest::StatusCode::UNAUTHORIZED => {
            AppError::Invalid("Der Hauptrechner nimmt diesen Code nicht an.".into())
        }
        reqwest::StatusCode::GONE => {
            AppError::NotFound("Der Hauptrechner hat den Netzbetrieb beendet.".into())
        }
        reqwest::StatusCode::TOO_MANY_REQUESTS => AppError::Invalid(
            "Zu viele falsche Codes. Bitte in einer Minute noch einmal versuchen.".into(),
        ),
        _ => {
            return response
                .error_for_status()
                .map_err(unreachable)?
                .json()
                .await
                .map_err(unreachable);
        }
    };
    Err(Failure::Refused(refused))
}

/// Waits for the host's changes and reloads this computer's windows on each one.
fn follow(app: &AppHandle, remote: Remote) -> AppResult<Client> {
    let http = http_client(Some(remote.pin.clone()), Arc::default())?;
    let connected = Arc::new(AtomicBool::new(false));
    let stop = Arc::new(AtomicBool::new(false));
    let client = Client {
        remote: remote.clone(),
        http: http.clone(),
        connected: Arc::clone(&connected),
        stop: Arc::clone(&stop),
    };
    let app = app.clone();
    async_runtime::spawn(async move {
        let url = format!("{}/changes?since=", base_url(&remote.address));
        let mut seen = None;
        while !stop.load(Ordering::Relaxed) {
            let since = seen.unwrap_or(u64::MAX);
            match request::<u64>(http.get(format!("{url}{since}")), &remote).await {
                Ok(current) => {
                    let was_connected = connected.swap(true, Ordering::Relaxed);
                    if Some(current) != seen || !was_connected {
                        seen = Some(current);
                        let _ = Changed.emit(&app);
                    }
                }
                Err(AppError::NotFound(_)) => {
                    if forget_host(&app, Some(&stop)) {
                        let _ = HostStopped {
                            host: remote.address.clone(),
                        }
                        .emit(&app);
                    }
                    break;
                }
                Err(err) => {
                    eprintln!("{err}");
                    // The next request gets its answer at once instead of waiting for a change.
                    seen = None;
                    if connected.swap(false, Ordering::Relaxed) {
                        let _ = Changed.emit(&app);
                    }
                    tokio::time::sleep(Duration::from_secs(2)).await;
                }
            }
        }
    });
    Ok(client)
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
            old.stopped.send_replace(true);
            old.tasks.iter().for_each(JoinHandle::abort);
        }
        if inner.config.code.is_empty() {
            inner.config.code = new_code();
        }
        ensure_certificate(&mut inner.config)?;
        if hosting {
            inner.hosting = Some(serve(&app, &inner.config)?);
        }
        inner.config.hosting = hosting;
    }
    network.save(&app);
    let _ = Changed.emit(&app);
    Ok(network.status())
}

/// Asks the local network for computers to connect to; takes about a second.
#[tauri::command]
pub async fn find_hosts(network: State<'_, Network>) -> AppResult<Vec<FoundHost>> {
    let networks = local_networks();
    if networks.is_empty() {
        return Err(AppError::Invalid(
            "Dieser Rechner ist mit keinem Netz verbunden.".into(),
        ));
    }
    let hosts = discovery::find(&networks).await;
    let inner = network.inner.lock().unwrap();
    let last = inner.config.last_host.as_ref();
    Ok(hosts
        .into_iter()
        .map(|(ip, greeting)| FoundHost {
            address: ip.to_string(),
            tournament: greeting.tournament(),
            fingerprint: short(&greeting.pin),
            is_last: last.is_some_and(|last| last.pin == greeting.pin),
            pin: greeting.pin,
        })
        .collect())
}

/// Works on the host's tournament from now on, if it accepts the code. The last host's code goes
/// only to that very computer, also where it has a new address. With `pin`, from `find_hosts`, any
/// code goes only to the computer with that certificate.
#[tauri::command]
pub async fn connect_host(
    app: AppHandle,
    network: State<'_, Network>,
    address: String,
    code: String,
    pin: Option<String>,
) -> AppResult<NetworkStatus> {
    let mut remote = Remote {
        address: address.trim().to_string(),
        code: code.trim().to_string(),
        pin: String::new(),
    };
    let seen = Arc::new(Mutex::new(None));
    let pin = known_pin(&network.inner.lock().unwrap().config, &remote.code).or(pin);
    let http = http_client(pin.clone(), Arc::clone(&seen))?;
    let url = format!("{}/ping", base_url(&remote.address));
    let answer = send::<String>(http.get(&url), &remote, TIMEOUT).await;
    let seen = seen.lock().unwrap().take();
    if pin.is_some() && seen.is_some() && seen != pin {
        return Err(AppError::Invalid(format!(
            "Unter {} meldet sich jetzt ein anderer Rechner. Lies Adresse und Code am Hauptrechner ab.",
            remote.address
        )));
    }
    answer.map_err(|failure| match failure {
        Failure::NotSent(_) => AppError::Invalid(format!(
            "Der Hauptrechner {} ist nicht erreichbar. Ist er an, im selben Netz und dort der Netzbetrieb geöffnet?",
            remote.address
        )),
        other => other.into(),
    })?;
    remote.pin = seen.ok_or_else(|| tls_error("kein Zertifikat"))?;
    {
        let mut inner = network.inner.lock().unwrap();
        if let Some(old) = inner.client.take() {
            old.stop.store(true, Ordering::Relaxed);
        }
        inner.client = Some(follow(&app, remote.clone())?);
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
    forget_host(&app, None);
    Ok(network.status())
}

/// Stops following the host, or only if `only` is still the current connection. True if it stopped one.
fn forget_host(app: &AppHandle, only: Option<&Arc<AtomicBool>>) -> bool {
    let network = app.state::<Network>();
    {
        let mut inner = network.inner.lock().unwrap();
        let current = inner.client.as_ref().map(|c| &c.stop);
        if only.is_some_and(|only| current.is_none_or(|c| !Arc::ptr_eq(c, only))) {
            return false;
        }
        if let Some(old) = inner.client.take() {
            old.stop.store(true, Ordering::Relaxed);
        }
        if let Some(host) = inner.config.host.take() {
            inner.config.last_host = Some(host);
        }
    }
    network.save(app);
    let _ = Changed.emit(app);
    true
}

/// The certificate a computer with this code must have, if the code is the last host's.
fn known_pin(config: &Config, code: &str) -> Option<String> {
    let last = config.last_host.as_ref()?;
    (last.code == code).then(|| last.pin.clone())
}

/// Forgets address and code of the last host, e.g. on a borrowed computer.
#[tauri::command]
pub async fn forget_last_host(
    app: AppHandle,
    network: State<'_, Network>,
) -> AppResult<NetworkStatus> {
    network.inner.lock().unwrap().config.last_host = None;
    network.save(&app);
    Ok(network.status())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn only_local_networks_may_connect() {
        for ip in [
            "192.168.1.5",
            "10.0.0.2",
            "172.16.4.1",
            "127.0.0.1",
            "169.254.1.1",
            "::1",
            "fd00::1",
        ] {
            assert!(is_local(ip.parse().unwrap()), "{ip}");
        }
        for ip in ["8.8.8.8", "100.64.0.1", "2001:db8::1", "::ffff:8.8.8.8"] {
            assert!(!is_local(ip.parse().unwrap()), "{ip}");
        }
    }

    #[tokio::test]
    async fn restarting_the_host_does_not_end_the_network_mode() {
        let ends = async |stop: fn(watch::Sender<bool>)| {
            let (sender, mut stopped) = watch::channel(false);
            stop(sender);
            tokio::time::timeout(Duration::from_millis(10), switched_off(&mut stopped))
                .await
                .is_ok()
        };
        assert!(ends(|sender| drop(sender.send_replace(true))).await);
        assert!(!ends(drop).await);
    }

    #[tokio::test]
    async fn a_change_that_arrives_twice_runs_once() {
        let answers = Answers::default();
        let runs = Arc::new(Mutex::new(0));
        let run = || {
            let runs = Arc::clone(&runs);
            async move {
                tokio::time::sleep(Duration::from_millis(50)).await;
                *runs.lock().unwrap() += 1;
                json!(*runs.lock().unwrap())
            }
        };
        // The connection breaks while the change still runs.
        let broken = tokio::time::timeout(Duration::from_millis(10), answers.once("a", run()));
        assert!(broken.await.is_err());
        assert_eq!(answers.once("a", run()).await, Some(json!(1)));
        assert_eq!(answers.once("b", run()).await, Some(json!(2)));
    }

    #[test]
    fn only_creating_the_same_again_counts_as_the_same_change() {
        let unanswered = Unanswered::default();
        let id = |command: &str, args: Value| unanswered.change(command, &args).id;
        let new = json!({ "id": null, "player": "Dora" });
        let lost = |command: &str, args: &Value| {
            let change = unanswered.change(command, args);
            unanswered.lost(change.clone());
            change.id
        };
        let first = lost("save_player", &new);
        let since = unanswered.change("save_player", &new).since;
        assert_eq!(lost("save_player", &new), first);
        // Losing it once more does not prolong it: the host forgets it all the same.
        assert_eq!(unanswered.change("save_player", &new).since, since);
        assert_ne!(
            id("save_player", json!({ "id": null, "player": "Tim" })),
            first
        );
        unanswered.answered();
        assert_ne!(id("save_player", new), first);

        let edit = json!({ "id": 3, "player": "Dora" });
        let first = lost("save_player", &edit);
        assert_ne!(id("save_player", edit), first);
    }

    #[test]
    fn five_wrong_codes_lock_the_address_out() {
        let lockout = Lockout::default();
        let (attacker, other) = (
            "192.168.1.9".parse().unwrap(),
            "192.168.1.10".parse().unwrap(),
        );
        for _ in 0..ATTEMPTS {
            assert_eq!(
                lockout.admit(attacker, false),
                Err(StatusCode::UNAUTHORIZED)
            );
        }
        assert_eq!(
            lockout.admit(attacker, true),
            Err(StatusCode::TOO_MANY_REQUESTS)
        );
        assert_eq!(lockout.admit(other, true), Ok(()));
    }

    #[test]
    fn trusts_only_the_certificate_seen_when_connecting() {
        let cert = |_| {
            let made = rcgen::generate_simple_self_signed(vec!["turnier-tt".into()]).unwrap();
            CertificateDer::from(made.cert.der().to_vec())
        };
        let (host, impostor) = (cert(1), cert(2));
        let pinned = Pinned {
            pin: Some(fingerprint(&host)),
            seen: Arc::default(),
            provider: provider(),
        };
        let verify = |cert: &CertificateDer| {
            let name = ServerName::try_from("192.168.1.20").unwrap();
            pinned.verify_server_cert(cert, &[], &name, &[], UnixTime::now())
        };
        assert!(verify(&host).is_ok());
        assert!(verify(&impostor).is_err());
        // To say that it is another computer.
        assert_eq!(*pinned.seen.lock().unwrap(), Some(fingerprint(&impostor)));
    }

    #[test]
    fn the_last_hosts_code_goes_only_to_that_computer() {
        let config = Config {
            last_host: Some(Remote {
                address: "192.168.1.20".into(),
                code: "12345678".into(),
                pin: "AB".into(),
            }),
            ..Config::default()
        };
        assert_eq!(known_pin(&config, "12345678"), Some("AB".into()));
        assert_eq!(known_pin(&config, "87654321"), None);
        assert_eq!(known_pin(&Config::default(), ""), None);
    }
}
