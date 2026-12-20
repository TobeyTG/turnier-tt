//! The MKTT Cup-System (HTTV/TTVN series): 6 rounds, 9–16 players, Swiss-style pairings
//! (ADR 0006).

use crate::score::SetScore;
use serde::Serialize;
use std::collections::{HashMap, HashSet};

pub const ROUNDS: u32 = 6;
pub const MIN_PLAYERS: usize = 9;
pub const MAX_PLAYERS: usize = 16;

/// A played (or bye) match of the Cup.
#[derive(Clone, Debug)]
pub struct CupMatch {
    pub player1: i32,
    /// `None` for a bye.
    pub player2: Option<i32>,
    pub winner: i32,
    pub sets: Vec<SetScore>,
}

#[derive(Clone, Copy, Debug, Default, PartialEq, Eq, Serialize, specta::Type)]
pub struct CupStanding {
    pub player_id: i32,
    pub position: u32,
    pub wins: u32,
    pub buchholz: u32,
    pub feinbuchholz: u32,
    pub sets_won: u32,
    pub sets_lost: u32,
}

/// Ranks by wins, Buchholz (opponents' wins), Feinbuchholz (opponents' Buchholz), set
/// difference, sets won; players still tied keep the seeding order of `seeded`.
pub fn ranking(seeded: &[i32], matches: &[CupMatch]) -> Vec<CupStanding> {
    let mut wins: HashMap<i32, u32> = HashMap::new();
    let mut opponents: HashMap<i32, Vec<i32>> = HashMap::new();
    let mut sets: HashMap<i32, (u32, u32)> = HashMap::new();
    for m in matches {
        *wins.entry(m.winner).or_default() += 1;
        let Some(player2) = m.player2 else { continue };
        opponents.entry(m.player1).or_default().push(player2);
        opponents.entry(player2).or_default().push(m.player1);
        for s in &m.sets {
            let first_won = s.player1 > s.player2;
            let (a, b) = (sets.entry(m.player1).or_default(), u32::from(first_won));
            a.0 += b;
            a.1 += 1 - b;
            let c = sets.entry(player2).or_default();
            c.0 += 1 - b;
            c.1 += b;
        }
    }
    let wins_of = |id: i32| wins.get(&id).copied().unwrap_or(0);
    let sum = |id: i32, of: &dyn Fn(i32) -> u32| -> u32 {
        opponents
            .get(&id)
            .map_or(0, |list| list.iter().map(|&o| of(o)).sum())
    };
    let buchholz = |id: i32| sum(id, &wins_of);
    let mut table: Vec<CupStanding> = seeded
        .iter()
        .map(|&id| {
            let (sets_won, sets_lost) = sets.get(&id).copied().unwrap_or_default();
            CupStanding {
                player_id: id,
                position: 0,
                wins: wins_of(id),
                buchholz: buchholz(id),
                feinbuchholz: sum(id, &buchholz),
                sets_won,
                sets_lost,
            }
        })
        .collect();
    // Stable: ties keep the seeding order.
    table.sort_by(|a, b| {
        let diff = |s: &CupStanding| i64::from(s.sets_won) - i64::from(s.sets_lost);
        (b.wins, b.buchholz, b.feinbuchholz, diff(b), b.sets_won).cmp(&(
            a.wins,
            a.buchholz,
            a.feinbuchholz,
            diff(a),
            a.sets_won,
        ))
    });
    for (index, standing) in table.iter_mut().enumerate() {
        standing.position = index as u32 + 1;
    }
    table
}

/// A player as the next round's draw sees them.
#[derive(Clone, Copy, Debug)]
pub struct Entry {
    pub id: i32,
    pub wins: u32,
    pub had_bye: bool,
}

/// The pairings of `round` (1-based); a `None` opponent is the bye.
/// `order` is the seeding order for rounds 1–4 and the current ranking for rounds 5–6.
pub fn pair_round(
    round: u32,
    order: &[Entry],
    played: &HashSet<(i32, i32)>,
) -> Vec<(i32, Option<i32>)> {
    let mut players = order.to_vec();
    let mut pairings = Vec::new();
    if players.len() % 2 == 1 {
        let bye = bye_index(&players);
        pairings.push((players.remove(bye).id, None));
    }
    let ids: Vec<i32> = players.iter().map(|p| p.id).collect();
    let pairs = match round {
        1 => {
            let half = ids.len() / 2;
            (0..half).map(|i| (ids[i], ids[i + half])).collect()
        }
        2..=4 => pair_by_wins(&players, played),
        _ => pair_all(&ids, played, Preference::Neighbour).unwrap_or_else(|| {
            pair_all(&ids, &HashSet::new(), Preference::Neighbour).expect("even count")
        }),
    };
    pairings.extend(pairs.into_iter().map(|(a, b)| (a, Some(b))));
    pairings
}

/// From the middle downwards, then upwards: the first player without a bye yet.
fn bye_index(players: &[Entry]) -> usize {
    let middle = players.len() / 2;
    (middle..players.len())
        .chain((0..middle).rev())
        .find(|&i| !players[i].had_bye)
        .unwrap_or(middle)
}

/// Within each group of equal wins first plays last; a group that is odd or cannot be paired
/// without a rematch takes the best players of the group below.
fn pair_by_wins(players: &[Entry], played: &HashSet<(i32, i32)>) -> Vec<(i32, i32)> {
    let mut rest: Vec<Entry> = players.to_vec();
    rest.sort_by_key(|p| std::cmp::Reverse(p.wins));
    let mut pairs = Vec::new();
    let mut pool: Vec<i32> = Vec::new();
    let mut next = 0;
    while next < rest.len() {
        let wins = rest[next].wins;
        while next < rest.len() && rest[next].wins == wins {
            pool.push(rest[next].id);
            next += 1;
        }
        loop {
            if pool.len().is_multiple_of(2)
                && let Some(found) = pair_all(&pool, played, Preference::Last)
            {
                pairs.extend(found);
                pool.clear();
                break;
            }
            if next == rest.len() {
                break;
            }
            pool.push(rest[next].id);
            next += 1;
        }
    }
    if !pool.is_empty() {
        // Only rematches are left at the bottom.
        pairs.extend(pair_all(&pool, &HashSet::new(), Preference::Last).expect("even count"));
    }
    pairs
}

#[derive(Clone, Copy)]
enum Preference {
    /// First plays last.
    Last,
    /// 1–2, 3–4, …
    Neighbour,
}

/// Pairs everyone without a rematch, trying opponents in the preferred order; backtracks.
fn pair_all(
    pool: &[i32],
    played: &HashSet<(i32, i32)>,
    preference: Preference,
) -> Option<Vec<(i32, i32)>> {
    let Some((&first, rest)) = pool.split_first() else {
        return Some(Vec::new());
    };
    let candidates: Vec<usize> = match preference {
        Preference::Last => (0..rest.len()).rev().collect(),
        Preference::Neighbour => (0..rest.len()).collect(),
    };
    for i in candidates {
        let opponent = rest[i];
        if played.contains(&key(first, opponent)) {
            continue;
        }
        let remaining: Vec<i32> = rest
            .iter()
            .enumerate()
            .filter(|&(j, _)| j != i)
            .map(|(_, &p)| p)
            .collect();
        if let Some(mut pairs) = pair_all(&remaining, played, preference) {
            pairs.insert(0, (first, opponent));
            return Some(pairs);
        }
    }
    None
}

/// The order-independent key of a pairing, for the `played` set.
pub fn key(a: i32, b: i32) -> (i32, i32) {
    (a.min(b), a.max(b))
}

#[cfg(test)]
mod tests {
    use super::*;

    fn entries(ids: impl IntoIterator<Item = i32>) -> Vec<Entry> {
        ids.into_iter()
            .map(|id| Entry {
                id,
                wins: 0,
                had_bye: false,
            })
            .collect()
    }

    #[test]
    fn round_one_pairs_n_with_n_plus_half() {
        let pairs = pair_round(1, &entries(1..=16), &HashSet::new());
        assert_eq!(pairs[0], (1, Some(9)));
        assert_eq!(pairs[7], (8, Some(16)));
    }

    #[test]
    fn round_one_gives_the_middle_player_the_bye() {
        let pairs = pair_round(1, &entries(1..=9), &HashSet::new());
        assert_eq!(pairs[0], (5, None));
        assert_eq!(
            &pairs[1..],
            &[(1, Some(6)), (2, Some(7)), (3, Some(8)), (4, Some(9))]
        );
    }

    #[test]
    fn a_bye_goes_to_someone_who_had_none_from_the_middle_down() {
        let mut order = entries(1..=9);
        order[4].had_bye = true;
        order[5].had_bye = true;
        assert_eq!(pair_round(2, &order, &HashSet::new())[0], (7, None));
    }

    #[test]
    fn rounds_two_to_four_fold_each_win_group_and_fill_odd_groups_from_below() {
        let wins = [1, 1, 1, 0, 0, 0];
        let order: Vec<Entry> = (1..=6)
            .zip(wins)
            .map(|(id, wins)| Entry {
                id,
                wins,
                had_bye: false,
            })
            .collect();
        // Winners 1, 2, 3 are odd: 4 (best of the losers) joins them; 1–4, 2–3, then 5–6.
        assert_eq!(
            pair_round(2, &order, &HashSet::new()),
            vec![(1, Some(4)), (2, Some(3)), (5, Some(6))]
        );
    }

    #[test]
    fn no_rematches_while_avoidable() {
        let order = entries(1..=4);
        let played = HashSet::from([key(1, 4), key(2, 3)]);
        assert_eq!(
            pair_round(2, &order, &played),
            vec![(1, Some(3)), (2, Some(4))]
        );
        let played = HashSet::from([key(1, 2)]);
        assert_eq!(
            pair_round(5, &order, &played),
            vec![(1, Some(3)), (2, Some(4))]
        );
    }

    #[test]
    fn ranking_by_wins_then_buchholz() {
        let won = |player1, player2, winner| CupMatch {
            player1,
            player2: Some(player2),
            winner,
            sets: vec![
                SetScore {
                    player1: 11,
                    player2: 5
                };
                3
            ]
            .into_iter()
            .map(|s| {
                if winner == player1 {
                    s
                } else {
                    SetScore {
                        player1: s.player2,
                        player2: s.player1,
                    }
                }
            })
            .collect(),
        };
        // 1, 2 and 3 win once each. 1 and 2 have Buchholz 1, 3 has 0 (beat the winless 4);
        // 2 is ahead of 1 on Feinbuchholz (2's opponents 1 and 4 have Buchholz 1 + 2).
        let matches = [won(1, 2, 1), won(3, 4, 3), won(2, 4, 2)];
        let table = ranking(&[1, 2, 3, 4], &matches);
        let order: Vec<i32> = table.iter().map(|s| s.player_id).collect();
        assert_eq!(order, vec![2, 1, 3, 4]);
        assert_eq!(
            (table[0].wins, table[0].buchholz, table[0].feinbuchholz),
            (1, 1, 3)
        );
        assert_eq!((table[1].buchholz, table[1].feinbuchholz), (1, 1));
        assert_eq!(table[2].buchholz, 0);
        assert_eq!((table[0].sets_won, table[0].sets_lost), (3, 3));
    }
}
