//! Finds the hosts in the local network, so that nobody has to type an address. A computer asks
//! everyone at once, every host answers with its tournament and the fingerprint of its certificate.
//! Anyone may ask and anyone may answer: the code is never part of it, and people compare the
//! fingerprint before they give a host the code.

use crate::network::{PORT, is_local};
use serde::{Deserialize, Serialize};
use std::future::Future;
use std::net::{IpAddr, Ipv4Addr, SocketAddr};
use std::time::Duration;
use tokio::net::UdpSocket;
use tokio::time::{Instant, sleep, timeout_at};

const QUESTION: &[u8] = b"Turnier-TT?";
/// Wi-Fi loses single packets, so the question goes out more than once.
const ASK: u32 = 3;
const PAUSE: Duration = Duration::from_millis(400);
/// More than any club has; the list must not grow without end.
const MOST: usize = 20;
const LONGEST_NAME: usize = 80;

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
pub struct Greeting {
    /// Tells our answers from those of other programs on this port.
    app: String,
    tournament: String,
    pub pin: String,
}

impl Greeting {
    pub fn new(tournament: &str, pin: String) -> Self {
        Self {
            app: "Turnier-TT".into(),
            tournament: tournament.chars().take(LONGEST_NAME).collect(),
            pin,
        }
    }

    pub fn tournament(&self) -> String {
        self.tournament.chars().take(LONGEST_NAME).collect()
    }

    fn read(bytes: &[u8]) -> Option<Self> {
        let greeting: Self = serde_json::from_slice(bytes).ok()?;
        let is_pin =
            greeting.pin.len() == 64 && greeting.pin.bytes().all(|b| b.is_ascii_hexdigit());
        (greeting.app == "Turnier-TT" && is_pin).then_some(greeting)
    }
}

/// Answers everyone in the local network who asks.
pub async fn answer<F: Future<Output = Greeting>>(socket: UdpSocket, greeting: impl Fn() -> F) {
    let mut buffer = [0; 64];
    loop {
        // Windows reports here that an earlier answer did not arrive.
        let Ok((length, peer)) = socket.recv_from(&mut buffer).await else {
            sleep(Duration::from_millis(100)).await;
            continue;
        };
        if &buffer[..length] != QUESTION || !is_local(peer.ip()) {
            continue;
        }
        if let Ok(json) = serde_json::to_vec(&greeting().await) {
            let _ = socket.send_to(&json, peer).await;
        }
    }
}

pub struct LocalNetwork {
    /// This computer's address in it.
    pub own: Ipv4Addr,
    pub everyone: Ipv4Addr,
}

/// The hosts in all these networks, in the order of their addresses.
pub async fn find(networks: &[LocalNetwork]) -> Vec<(IpAddr, Greeting)> {
    let searches = networks.iter().map(|network| async {
        // Some routers let only one of the two through.
        let everyone = [Ipv4Addr::BROADCAST, network.everyone];
        let targets = everyone.map(|ip| SocketAddr::from((ip, PORT)));
        // A network that has just gone must not hide the hosts in the others.
        ask(network.own, &targets).await.unwrap_or_default()
    });
    let mut found = futures::future::join_all(searches).await.concat();
    found.sort_by_key(|(ip, _)| *ip);
    found.dedup_by_key(|(ip, _)| *ip);
    found
}

async fn ask(own: Ipv4Addr, targets: &[SocketAddr]) -> std::io::Result<Vec<(IpAddr, Greeting)>> {
    // From this address, or a computer with several networks might ask in the wrong one.
    let socket = UdpSocket::bind((own, 0)).await?;
    socket.set_broadcast(true)?;
    let mut found: Vec<(IpAddr, Greeting)> = Vec::new();
    let mut buffer = [0; 1024];
    for _ in 0..ASK {
        for target in targets {
            let _ = socket.send_to(QUESTION, target).await;
        }
        let end = Instant::now() + PAUSE;
        while let Ok(answer) = timeout_at(end, socket.recv_from(&mut buffer)).await {
            let Ok((length, peer)) = answer else { continue };
            let known = found.iter().any(|(ip, _)| *ip == peer.ip());
            if known || found.len() == MOST || !is_local(peer.ip()) {
                continue;
            }
            if let Some(greeting) = Greeting::read(&buffer[..length]) {
                found.push((peer.ip(), greeting));
            }
        }
    }
    Ok(found)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[tokio::test]
    async fn a_host_answers_whoever_asks_and_is_listed_once() {
        let host = UdpSocket::bind((Ipv4Addr::LOCALHOST, 0)).await.unwrap();
        let address = host.local_addr().unwrap();
        let greeting = Greeting::new("Vereinsmeisterschaft", "AB".repeat(32));
        let expected = greeting.clone();
        tokio::spawn(answer(host, move || std::future::ready(greeting.clone())));
        let found = ask(Ipv4Addr::LOCALHOST, &[address]).await.unwrap();
        assert_eq!(found, [(IpAddr::from(Ipv4Addr::LOCALHOST), expected)]);
    }

    #[test]
    fn takes_only_answers_of_turnier_tt() {
        let json = |app: &str, pin: &str| {
            format!(r#"{{"app":"{app}","tournament":"T","pin":"{pin}"}}"#).into_bytes()
        };
        let pin = "0F".repeat(32);
        assert!(Greeting::read(&json("Turnier-TT", &pin)).is_some());
        assert!(Greeting::read(&json("Drucker", &pin)).is_none());
        assert!(Greeting::read(&json("Turnier-TT", "AB12")).is_none());
        assert!(Greeting::read(b"Turnier-TT?").is_none());
    }

    #[test]
    fn a_long_name_is_cut_not_refused() {
        let greeting = Greeting::new(&"ü".repeat(500), "0F".repeat(32));
        assert_eq!(greeting.tournament().chars().count(), LONGEST_NAME);
        assert!(serde_json::to_vec(&greeting).unwrap().len() < 1024);
    }
}
