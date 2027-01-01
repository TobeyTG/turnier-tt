use crate::score::SetScore;
use serde::Serialize;
use std::cmp::Ordering;

/// A finished match between two players of the group.
#[derive(Clone, Debug)]
pub struct PlayedMatch {
    pub player1: i32,
    pub player2: i32,
    pub sets: Vec<SetScore>,
}

#[derive(Clone, Copy, Debug, Default, PartialEq, Eq, Serialize, specta::Type)]
pub struct PlayerRecord {
    pub matches_won: u32,
    pub matches_lost: u32,
    /// Team matches can end even (8:8); singles never do.
    pub matches_drawn: u32,
    pub sets_won: u32,
    pub sets_lost: u32,
    pub balls_won: u32,
    pub balls_lost: u32,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct Standing {
    pub player_id: i32,
    pub position: u32,
    pub record: PlayerRecord,
}

impl PlayedMatch {
    /// The record of `player` from this match, or `None` if they did not play in it.
    fn record_for(&self, player: i32) -> Option<PlayerRecord> {
        let first = if self.player1 == player {
            true
        } else if self.player2 == player {
            false
        } else {
            return None;
        };
        let points: Vec<(u32, u32)> = self
            .sets
            .iter()
            .map(|s| {
                if first {
                    (s.player1, s.player2)
                } else {
                    (s.player2, s.player1)
                }
            })
            .map(|(own, other)| (own as u32, other as u32))
            .collect();
        let sets_won = points.iter().filter(|(own, other)| own > other).count() as u32;
        let sets_lost = points.len() as u32 - sets_won;
        Some(PlayerRecord {
            matches_won: u32::from(sets_won > sets_lost),
            matches_lost: u32::from(sets_lost > sets_won),
            matches_drawn: u32::from(sets_won == sets_lost && sets_won > 0),
            sets_won,
            sets_lost,
            balls_won: points.iter().map(|(own, _)| own).sum(),
            balls_lost: points.iter().map(|(_, other)| other).sum(),
        })
    }
}

impl PlayerRecord {
    fn add(mut self, other: PlayerRecord) -> PlayerRecord {
        self.matches_won += other.matches_won;
        self.matches_lost += other.matches_lost;
        self.matches_drawn += other.matches_drawn;
        self.sets_won += other.sets_won;
        self.sets_lost += other.sets_lost;
        self.balls_won += other.balls_won;
        self.balls_lost += other.balls_lost;
        self
    }
}

fn record_of<'a>(player: i32, matches: impl Iterator<Item = &'a PlayedMatch>) -> PlayerRecord {
    matches
        .filter_map(|m| m.record_for(player))
        .fold(PlayerRecord::default(), PlayerRecord::add)
}

fn by_match_difference(a: &PlayerRecord, b: &PlayerRecord) -> Ordering {
    let diff = |r: &PlayerRecord| i64::from(r.matches_won) - i64::from(r.matches_lost);
    diff(b).cmp(&diff(a))
}

type Criterion = fn(&PlayerRecord, &PlayerRecord) -> Ordering;

/// Better ratio first; `x:0` beats every finite ratio. Nothing played is level: `0:0` would tie with
/// every ratio, and unequal players with one such between them would be split forever.
fn by_ratio(a: (u32, u32), b: (u32, u32)) -> Ordering {
    let level = |r| if r == (0, 0) { (1, 1) } else { r };
    let (a, b) = (level(a), level(b));
    (u64::from(b.0) * u64::from(a.1)).cmp(&(u64::from(a.0) * u64::from(b.1)))
}

fn by_set_ratio(a: &PlayerRecord, b: &PlayerRecord) -> Ordering {
    by_ratio((a.sets_won, a.sets_lost), (b.sets_won, b.sets_lost))
}

fn by_ball_ratio(a: &PlayerRecord, b: &PlayerRecord) -> Ordering {
    by_ratio((a.balls_won, a.balls_lost), (b.balls_won, b.balls_lost))
}

/// Ranks a group by the DTTB/ITTF rules (ADR 0005):
/// match difference over all matches, then for every tie only the matches between the tied
/// players: match difference, set ratio, ball ratio, applied again to each subgroup still tied.
/// Players still tied keep the order of `players` (the draw order).
pub fn standings(players: &[i32], matches: &[PlayedMatch]) -> Vec<Standing> {
    let overall = |player: i32| record_of(player, matches.iter());
    let order = split_and_resolve(players.to_vec(), matches, |a, b| {
        by_match_difference(&overall(*a), &overall(*b))
    });
    order
        .into_iter()
        .zip(1..)
        .map(|(player_id, position)| Standing {
            player_id,
            position,
            record: overall(player_id),
        })
        .collect()
}

/// Sorts by `criterion`, then resolves every group of equal players by direct comparison.
fn split_and_resolve(
    mut players: Vec<i32>,
    matches: &[PlayedMatch],
    criterion: impl Fn(&i32, &i32) -> Ordering,
) -> Vec<i32> {
    players.sort_by(&criterion);
    let mut result = Vec::with_capacity(players.len());
    for tied in players.chunk_by(|a, b| criterion(a, b) == Ordering::Equal) {
        result.extend(direct_comparison(tied, matches));
    }
    result
}

fn direct_comparison(tied: &[i32], matches: &[PlayedMatch]) -> Vec<i32> {
    if tied.len() < 2 {
        return tied.to_vec();
    }
    let between: Vec<PlayedMatch> = matches
        .iter()
        .filter(|m| tied.contains(&m.player1) && tied.contains(&m.player2))
        .cloned()
        .collect();
    let record = |player: i32| record_of(player, between.iter());
    let criteria: [Criterion; 3] = [by_match_difference, by_set_ratio, by_ball_ratio];
    for criterion in criteria {
        let first = record(tied[0]);
        if tied
            .iter()
            .any(|&p| criterion(&record(p), &first) != Ordering::Equal)
        {
            return split_and_resolve(tied.to_vec(), &between, |a, b| {
                criterion(&record(*a), &record(*b))
            });
        }
    }
    tied.to_vec()
}

#[cfg(test)]
mod tests {
    use super::*;

    /// A match from short notation, `player1` won the sets with positive numbers.
    fn m(player1: i32, player2: i32, sets: &[i32]) -> PlayedMatch {
        PlayedMatch {
            player1,
            player2,
            sets: sets
                .iter()
                .map(|&n| crate::score::parse_set(&n.to_string()).unwrap())
                .collect(),
        }
    }

    fn order(players: &[i32], matches: &[PlayedMatch]) -> Vec<i32> {
        standings(players, matches)
            .iter()
            .map(|s| s.player_id)
            .collect()
    }

    #[test]
    fn no_tie() {
        let matches = [
            m(1, 2, &[1, 1, 1]),
            m(1, 3, &[1, 1, 1]),
            m(2, 3, &[1, 1, 1]),
        ];
        assert_eq!(order(&[3, 2, 1], &matches), vec![1, 2, 3]);
    }

    #[test]
    fn two_way_tie_is_decided_by_the_direct_match() {
        // 1 and 2 both have 2 wins; 2 beat 1 directly, even though 1 has the better overall sets.
        let matches = [
            m(2, 1, &[-1, 5, 5, 5]),
            m(1, 3, &[0, 0, 0]),
            m(1, 4, &[0, 0, 0]),
            m(2, 3, &[9, -9, 9, -9, 9]),
            m(2, 4, &[-9, -9, -9]),
            m(3, 4, &[1, 1, 1]),
        ];
        let result = standings(&[1, 2, 3, 4], &matches);
        assert_eq!(
            result.iter().map(|s| s.player_id).collect::<Vec<_>>(),
            vec![2, 1, 3, 4]
        );
        assert_eq!(result[1].record.sets_won, 7);
    }

    #[test]
    fn three_way_circular_tie_is_decided_by_sets_between_them() {
        // 1 beats 2, 2 beats 3, 3 beats 1. Sets: 1 = 5:3, 3 = 4:5, 2 = 3:4.
        let matches = [
            m(1, 2, &[1, 1, 1]),
            m(2, 3, &[1, 1, -1, 1]),
            m(3, 1, &[1, -1, -1, 1, 1]),
        ];
        assert_eq!(order(&[3, 2, 1], &matches), vec![1, 3, 2]);
    }

    #[test]
    fn subgroup_still_tied_goes_back_to_its_direct_match() {
        // Circular tie, all 4:4 in sets. Balls: 1 is worst (6/7), 2 and 3 are level (13/12),
        // so only the match between 2 and 3 counts for them: 2 won it.
        let matches = [
            m(1, 2, &[-1, 1, 1, 5]),
            m(2, 3, &[-1, 1, 1, 1]),
            m(3, 1, &[-5, 1, 1, 1]),
        ];
        assert_eq!(order(&[3, 2, 1], &matches), vec![2, 3, 1]);
    }

    #[test]
    fn full_tie_keeps_the_draw_order() {
        let matches = [
            m(1, 2, &[1, -1, 1, -1, 1]),
            m(2, 3, &[1, -1, 1, -1, 1]),
            m(3, 1, &[1, -1, 1, -1, 1]),
        ];
        assert_eq!(order(&[2, 3, 1], &matches), vec![2, 3, 1]);
        assert_eq!(order(&[5, 6], &[]), vec![5, 6]);
    }

    #[test]
    fn a_circle_beside_players_without_a_match_is_ranked_in_every_draw_order() {
        // 1 beats 2, 2 beats 3, 3 beats 1; 4 and 5 have not played yet.
        let matches = [
            m(1, 2, &[1, 1, 1]),
            m(2, 3, &[1, 1, -1, 1]),
            m(3, 1, &[1, -1, -1, 1, 1]),
        ];
        for code in 0..5usize.pow(5) {
            let draw: Vec<i32> = (0..5)
                .map(|i| (code / 5usize.pow(i) % 5) as i32 + 1)
                .collect();
            if (1..=5).all(|id| draw.contains(&id)) {
                let result = order(&draw, &matches);
                // Sets between them: 1 = 5:3, 3 = 4:5, 2 = 3:4, and level without a match.
                assert_eq!(result[0], 1, "{draw:?}");
                assert_eq!(result[3..], [3, 2], "{draw:?}");
            }
        }
    }

    #[test]
    fn ratio_with_no_losses_is_best() {
        let a = PlayerRecord {
            sets_won: 3,
            sets_lost: 0,
            ..Default::default()
        };
        let b = PlayerRecord {
            sets_won: 9,
            sets_lost: 1,
            ..Default::default()
        };
        assert_eq!(by_set_ratio(&a, &b), Ordering::Less);
    }

    #[test]
    fn records_count_matches_sets_and_balls() {
        let result = standings(&[1, 2], &[m(1, 2, &[5, -9, 10])]);
        assert_eq!(
            result[0].record,
            PlayerRecord {
                matches_won: 1,
                matches_lost: 0,
                matches_drawn: 0,
                sets_won: 2,
                sets_lost: 1,
                balls_won: 9 + 11 + 12,
                balls_lost: 5 + 11 + 10
            }
        );
        assert_eq!(result[1].record.matches_lost, 1);
    }
}
