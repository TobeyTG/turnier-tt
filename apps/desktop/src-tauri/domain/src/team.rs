//! Team matches by the systems of the DTTB Wettspielordnung (WO E 6): which games are played in
//! which order, and when the team match is decided.

use crate::score::Side;
use serde::Serialize;

/// One game of a team match. Numbers are the place in the lineup (1 = A1/B1) or the double.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, specta::Type)]
#[serde(tag = "kind", rename_all = "snake_case")]
pub enum Slot {
    Single { home: u8, away: u8 },
    Double { home: u8, away: u8 },
}

const fn s(home: u8, away: u8) -> Slot {
    Slot::Single { home, away }
}
const fn d(home: u8, away: u8) -> Slot {
    Slot::Double { home, away }
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, specta::Type)]
pub struct TeamSystem {
    pub key: &'static str,
    pub label: &'static str,
    /// Sollstärke: players in a full team.
    pub players: u8,
    /// Mindeststärke: fewer and the team cannot play.
    pub min_players: u8,
    /// Different doubles a team sets up.
    pub doubles: u8,
}

pub const SYSTEMS: [TeamSystem; 6] = [
    TeamSystem {
        key: "paarkreuz",
        label: "Sechser-Paarkreuz (3 Doppel, 12 Einzel)",
        players: 6,
        min_players: 4,
        doubles: 3,
    },
    TeamSystem {
        key: "bundessystem",
        label: "Bundessystem, Vierer (2 Doppel, 8 Einzel)",
        players: 4,
        min_players: 3,
        doubles: 2,
    },
    TeamSystem {
        key: "werner_scheffler",
        label: "Werner-Scheffler, Vierer (2 Doppel, 12 Einzel)",
        players: 4,
        min_players: 3,
        doubles: 2,
    },
    TeamSystem {
        key: "braunschweiger",
        label: "Braunschweiger System, Dreier/Vierer",
        players: 4,
        min_players: 2,
        doubles: 2,
    },
    TeamSystem {
        key: "swaythling",
        label: "Modifizierter Swaythling-Cup, Dreier (1 Doppel, 6 Einzel)",
        players: 3,
        min_players: 2,
        doubles: 1,
    },
    TeamSystem {
        key: "corbillon",
        label: "Corbillon-Cup, Zweier (1 Doppel, 4 Einzel)",
        players: 2,
        min_players: 2,
        doubles: 1,
    },
];

pub fn system(key: &str) -> Option<TeamSystem> {
    SYSTEMS.into_iter().find(|s| s.key == key)
}

const PAARKREUZ: [Slot; 16] = [
    d(1, 2),
    d(2, 1),
    d(3, 3),
    s(1, 2),
    s(2, 1),
    s(3, 4),
    s(4, 3),
    s(5, 6),
    s(6, 5),
    s(1, 1),
    s(2, 2),
    s(3, 3),
    s(4, 4),
    s(5, 5),
    s(6, 6),
    d(1, 1),
];
const BUNDESSYSTEM: [Slot; 10] = [
    d(1, 1),
    d(2, 2),
    s(1, 2),
    s(2, 1),
    s(3, 4),
    s(4, 3),
    s(1, 1),
    s(2, 2),
    s(3, 3),
    s(4, 4),
];
const WERNER_SCHEFFLER: [Slot; 14] = [
    d(1, 1),
    d(2, 2),
    s(1, 2),
    s(2, 1),
    s(3, 4),
    s(4, 3),
    s(1, 1),
    s(2, 2),
    s(3, 3),
    s(4, 4),
    s(3, 1),
    s(1, 3),
    s(2, 4),
    s(4, 2),
];
const BRAUNSCHWEIG_4_4: [Slot; 10] = [
    d(1, 1),
    d(2, 2),
    s(1, 1),
    s(2, 2),
    s(3, 3),
    s(4, 4),
    s(1, 2),
    s(2, 1),
    s(3, 4),
    s(4, 3),
];
const BRAUNSCHWEIG_4_3: [Slot; 10] = [
    d(1, 1),
    s(3, 3),
    s(1, 2),
    s(2, 1),
    s(4, 2),
    s(1, 1),
    s(4, 3),
    s(2, 2),
    s(1, 3),
    s(3, 1),
];
const BRAUNSCHWEIG_3_4: [Slot; 10] = [
    d(1, 1),
    s(3, 3),
    s(2, 1),
    s(1, 2),
    s(2, 4),
    s(1, 1),
    s(3, 4),
    s(2, 2),
    s(3, 1),
    s(1, 3),
];
const BRAUNSCHWEIG_3_3: [Slot; 10] = [
    d(1, 1),
    s(1, 2),
    s(2, 1),
    s(3, 2),
    s(2, 3),
    s(1, 1),
    s(3, 3),
    s(2, 2),
    s(3, 1),
    s(1, 3),
];
const SWAYTHLING: [Slot; 7] = [
    s(1, 2),
    s(2, 1),
    s(3, 3),
    d(1, 1),
    s(1, 1),
    s(3, 2),
    s(2, 3),
];
const CORBILLON: [Slot; 5] = [s(1, 1), s(2, 2), d(1, 1), s(1, 2), s(2, 1)];

/// The games in order. The Braunschweiger System depends on whether each team plays with three or
/// four (`home_players`, `away_players`); the others ignore them.
pub fn slots(key: &str, home_players: usize, away_players: usize) -> &'static [Slot] {
    match key {
        "paarkreuz" => &PAARKREUZ,
        "bundessystem" => &BUNDESSYSTEM,
        "werner_scheffler" => &WERNER_SCHEFFLER,
        "braunschweiger" => match (home_players >= 4, away_players >= 4) {
            (true, true) => &BRAUNSCHWEIG_4_4,
            (true, false) => &BRAUNSCHWEIG_4_3,
            (false, true) => &BRAUNSCHWEIG_3_4,
            (false, false) => &BRAUNSCHWEIG_3_3,
        },
        "swaythling" => &SWAYTHLING,
        "corbillon" => &CORBILLON,
        _ => &[],
    }
}

/// The games a team needs to win (WO E 2.5: the "Siegpunkt").
pub fn win_point(games: usize) -> u32 {
    games as u32 / 2 + 1
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, specta::Type)]
pub struct TeamScore {
    pub home: u32,
    pub away: u32,
    /// Decided: a team has the win point, or every game is played (`play_all` waits for that).
    pub done: bool,
    /// `None` for a draw or while open.
    pub winner: Option<Side>,
}

/// `void` games had no player on either side (WO E 2.4): they count for nobody but are decided.
pub fn score(results: &[Option<Side>], void: usize, play_all: bool) -> TeamScore {
    let home = results
        .iter()
        .filter(|r| **r == Some(Side::Player1))
        .count() as u32;
    let away = results
        .iter()
        .filter(|r| **r == Some(Side::Player2))
        .count() as u32;
    let all = results.iter().filter(|r| r.is_none()).count() <= void;
    let point = win_point(results.len());
    let done = all || !play_all && (home >= point || away >= point);
    let winner = match home.cmp(&away) {
        _ if !done => None,
        std::cmp::Ordering::Greater => Some(Side::Player1),
        std::cmp::Ordering::Less => Some(Side::Player2),
        std::cmp::Ordering::Equal => None,
    };
    TeamScore {
        home,
        away,
        done,
        winner,
    }
}

/// WO E 5.2: in the Paarkreuz system, double 2 has the lower sum of lineup places than double 3
/// (ties: the one with the highest placed player). Double 1 is free.
pub fn paarkreuz_doubles_in_order(doubles: &[(u8, u8)]) -> bool {
    let [_, second, third] = doubles else {
        return true;
    };
    let key = |(a, b): (u8, u8)| (a + b, a.min(b));
    key(*second) <= key(*third)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn every_system_has_its_games_and_win_point() {
        let games = |key| slots(key, 4, 4).len();
        assert_eq!(games("paarkreuz"), 16);
        assert_eq!(win_point(16), 9);
        assert_eq!(games("bundessystem"), 10);
        assert_eq!(win_point(10), 6);
        assert_eq!(games("werner_scheffler"), 14);
        assert_eq!(win_point(14), 8);
        assert_eq!(games("swaythling"), 7);
        assert_eq!(win_point(7), 4);
        assert_eq!(games("corbillon"), 5);
        assert_eq!(win_point(5), 3);
        assert_eq!(slots("braunschweiger", 3, 4)[4], s(2, 4));
        assert_eq!(slots("braunschweiger", 3, 3).len(), 10);
    }

    #[test]
    fn no_slot_asks_for_a_player_the_team_does_not_have() {
        for system in SYSTEMS {
            for (home, away) in [(4, 4), (4, 3), (3, 4), (3, 3)] {
                let (home, away) = if system.key == "braunschweiger" {
                    (home, away)
                } else {
                    (system.players as usize, system.players as usize)
                };
                for slot in slots(system.key, home, away) {
                    match *slot {
                        Slot::Single { home: h, away: a } => {
                            assert!(h as usize <= home && a as usize <= away, "{}", system.key);
                        }
                        Slot::Double { home: h, away: a } => {
                            assert!(h <= system.doubles && a <= system.doubles, "{}", system.key);
                        }
                    }
                }
            }
        }
    }

    #[test]
    fn a_team_match_ends_at_the_win_point_unless_all_games_are_played() {
        let won = |n| vec![Some(Side::Player1); n];
        let mut results = won(6);
        results.extend([None; 4]);
        assert_eq!(
            score(&results, 0, false),
            TeamScore {
                home: 6,
                away: 0,
                done: true,
                winner: Some(Side::Player1)
            }
        );
        assert!(!score(&results, 0, true).done);

        let mut even = won(8);
        even.extend([Some(Side::Player2); 8]);
        let draw = score(&even, 0, false);
        assert!(draw.done && draw.winner.is_none());
    }

    #[test]
    fn paarkreuz_double_two_has_the_lower_places() {
        assert!(paarkreuz_doubles_in_order(&[(1, 2), (3, 4), (5, 6)]));
        assert!(!paarkreuz_doubles_in_order(&[(1, 2), (5, 6), (3, 4)]));
        assert!(paarkreuz_doubles_in_order(&[(5, 6), (1, 4), (2, 3)]));
        assert!(!paarkreuz_doubles_in_order(&[(5, 6), (2, 3), (1, 4)]));
    }
}
