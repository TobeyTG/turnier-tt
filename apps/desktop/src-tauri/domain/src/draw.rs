use rand::Rng;
use rand::seq::{IndexedRandom, SliceRandom};

#[derive(Clone, Debug)]
pub struct Entrant {
    pub id: i32,
    pub club: Option<String>,
    pub ttr: i32,
    /// Seeding position (1 = best), set by the tournament director.
    pub seed: Option<i32>,
}

/// MKTT names groups A to Z and numbers them after that.
pub fn group_name(index: usize) -> String {
    match u8::try_from(index) {
        Ok(i) if i < 26 => char::from(b'A' + i).to_string(),
        _ => (index + 1).to_string(),
    }
}

/// Distributes entrants over `group_count` groups.
///
/// Seeded players go first in snake order (1 → A, 2 → B, …, then back from the last group).
/// The others follow by TTR, each into one of the smallest groups, preferring the group with
/// the fewest players of the same club; remaining ties are drawn at random.
pub fn draw_groups(entrants: &[Entrant], group_count: usize, rng: &mut impl Rng) -> Vec<Vec<i32>> {
    let mut groups: Vec<Vec<&Entrant>> = vec![Vec::new(); group_count];
    if group_count == 0 {
        return Vec::new();
    }

    let mut seeded: Vec<&Entrant> = entrants.iter().filter(|e| e.seed.is_some()).collect();
    seeded.sort_by_key(|e| e.seed);
    for (i, entrant) in seeded.into_iter().enumerate() {
        let lap = i / group_count;
        let pos = i % group_count;
        let index = if lap.is_multiple_of(2) {
            pos
        } else {
            group_count - 1 - pos
        };
        groups[index].push(entrant);
    }

    let mut rest: Vec<&Entrant> = entrants.iter().filter(|e| e.seed.is_none()).collect();
    rest.shuffle(rng);
    rest.sort_by_key(|e| std::cmp::Reverse(e.ttr));
    for entrant in rest {
        let smallest = groups.iter().map(Vec::len).min().unwrap_or(0);
        let same_club = |group: &Vec<&Entrant>| {
            group
                .iter()
                .filter(|other| entrant.club.is_some() && other.club == entrant.club)
                .count()
        };
        let candidates: Vec<usize> = (0..group_count)
            .filter(|&i| groups[i].len() == smallest)
            .collect();
        let fewest = candidates
            .iter()
            .map(|&i| same_club(&groups[i]))
            .min()
            .unwrap_or(0);
        let best: Vec<usize> = candidates
            .into_iter()
            .filter(|&i| same_club(&groups[i]) == fewest)
            .collect();
        let &index = best.choose(rng).expect("at least one group");
        groups[index].push(entrant);
    }

    groups
        .into_iter()
        .map(|group| group.into_iter().map(|e| e.id).collect())
        .collect()
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct Pairing {
    pub round: i32,
    pub player1: i32,
    pub player2: i32,
}

/// Round robin by the circle method: everyone plays everyone once,
/// with `players.len() - 1` rounds (one more with an odd count, where one player rests).
pub fn round_robin(players: &[i32]) -> Vec<Pairing> {
    let mut slots: Vec<Option<i32>> = players.iter().copied().map(Some).collect();
    if slots.len() % 2 == 1 {
        slots.push(None);
    }
    let n = slots.len();
    let mut pairings = Vec::new();
    for round in 1..n {
        for i in 0..n / 2 {
            if let (Some(player1), Some(player2)) = (slots[i], slots[n - 1 - i]) {
                pairings.push(Pairing {
                    round: round as i32,
                    player1,
                    player2,
                });
            }
        }
        slots[1..].rotate_right(1);
    }
    pairings
}

/// Orders a group for [`round_robin`] so that players of the same club meet in round 1
/// (DTTB rule): club mates take the slots the circle method pairs first, everyone else keeps
/// their order. `players` is `(id, club)` in seeding order.
pub fn club_mates_first(players: &[(i32, Option<&str>)]) -> Vec<i32> {
    let len = players.len();
    // With an odd count, slot 0 rests in round 1.
    let mut round_one = (len % 2..len / 2 + len % 2).map(|i| (i, len - 1 - i + len % 2));
    let mut slots: Vec<Option<i32>> = vec![None; len];
    let mut placed = vec![false; len];
    for i in 0..len {
        let Some(club) = players[i].1.filter(|_| !placed[i]) else {
            continue;
        };
        let Some(j) = (i + 1..len).find(|&j| !placed[j] && players[j].1 == Some(club)) else {
            continue;
        };
        let Some((a, b)) = round_one.next() else {
            break;
        };
        slots[a] = Some(players[i].0);
        slots[b] = Some(players[j].0);
        placed[i] = true;
        placed[j] = true;
    }
    let mut rest = (0..len).filter(|&i| !placed[i]).map(|i| players[i].0);
    slots
        .into_iter()
        .map(|slot| slot.or_else(|| rest.next()).expect("one slot per player"))
        .collect()
}

#[cfg(test)]
mod tests {
    use super::*;
    use rand::SeedableRng;
    use rand::rngs::StdRng;
    use std::collections::HashSet;

    fn entrant(id: i32, club: &str, ttr: i32, seed: Option<i32>) -> Entrant {
        Entrant {
            id,
            club: Some(club.into()),
            ttr,
            seed,
        }
    }

    #[test]
    fn group_names() {
        assert_eq!(group_name(0), "A");
        assert_eq!(group_name(25), "Z");
        assert_eq!(group_name(26), "27");
    }

    #[test]
    fn seeded_players_are_placed_in_snake_order() {
        let entrants: Vec<Entrant> = (1..=6)
            .map(|i| entrant(i, &format!("C{i}"), 1000, Some(i)))
            .collect();
        let groups = draw_groups(&entrants, 3, &mut StdRng::seed_from_u64(1));
        assert_eq!(groups, vec![vec![1, 6], vec![2, 5], vec![3, 4]]);
    }

    #[test]
    fn groups_are_even_and_everyone_is_drawn_once() {
        let entrants: Vec<Entrant> = (1..=11)
            .map(|i| entrant(i, &format!("C{i}"), 1000 + i, None))
            .collect();
        for seed in 0..20 {
            let groups = draw_groups(&entrants, 3, &mut StdRng::seed_from_u64(seed));
            let mut sizes: Vec<usize> = groups.iter().map(Vec::len).collect();
            sizes.sort();
            assert_eq!(sizes, vec![3, 4, 4]);
            let all: HashSet<i32> = groups.into_iter().flatten().collect();
            assert_eq!(all.len(), 11);
        }
    }

    #[test]
    fn players_of_the_same_club_are_separated_when_possible() {
        let mut entrants = vec![
            entrant(1, "TTC", 1800, None),
            entrant(2, "TTC", 1700, None),
            entrant(3, "TTC", 1600, None),
            entrant(4, "TTC", 1500, None),
        ];
        entrants.extend((5..=12).map(|i| entrant(i, &format!("C{i}"), 1000 + i, None)));
        for seed in 0..50 {
            let groups = draw_groups(&entrants, 4, &mut StdRng::seed_from_u64(seed));
            for group in &groups {
                assert_eq!(
                    group.iter().filter(|id| **id <= 4).count(),
                    1,
                    "seed {seed}: {groups:?}"
                );
            }
        }
    }

    #[test]
    fn strongest_unseeded_players_are_spread() {
        let entrants: Vec<Entrant> = (1..=8)
            .map(|i| entrant(i, &format!("C{i}"), 2000 - i * 100, None))
            .collect();
        let groups = draw_groups(&entrants, 4, &mut StdRng::seed_from_u64(7));
        for group in &groups {
            assert_eq!(group.iter().filter(|id| **id <= 4).count(), 1);
        }
    }

    #[test]
    fn round_robin_pairs_everyone_once() {
        for n in 2..=9 {
            let players: Vec<i32> = (1..=n).collect();
            let pairings = round_robin(&players);
            assert_eq!(pairings.len(), (n * (n - 1) / 2) as usize);
            let pairs: HashSet<(i32, i32)> = pairings
                .iter()
                .map(|p| (p.player1.min(p.player2), p.player1.max(p.player2)))
                .collect();
            assert_eq!(pairs.len(), pairings.len());
            for round in 1..=pairings.iter().map(|p| p.round).max().unwrap() {
                let mut seen = HashSet::new();
                for p in pairings.iter().filter(|p| p.round == round) {
                    assert!(
                        seen.insert(p.player1) && seen.insert(p.player2),
                        "player twice in round {round}"
                    );
                }
            }
        }
    }

    #[test]
    fn club_mates_meet_in_round_one() {
        let round_one = |players: &[(i32, Option<&str>)]| -> HashSet<(i32, i32)> {
            round_robin(&club_mates_first(players))
                .into_iter()
                .filter(|p| p.round == 1)
                .map(|p| (p.player1.min(p.player2), p.player1.max(p.player2)))
                .collect()
        };
        let even = [
            (1, Some("A")),
            (2, Some("B")),
            (3, Some("A")),
            (4, Some("C")),
        ];
        assert_eq!(round_one(&even), HashSet::from([(1, 3), (2, 4)]));
        let odd = [
            (1, Some("A")),
            (2, Some("B")),
            (3, Some("B")),
            (4, Some("A")),
            (5, None),
        ];
        assert_eq!(round_one(&odd), HashSet::from([(1, 4), (2, 3)]));
        let none = [(1, None), (2, Some("X")), (3, Some("Y"))];
        assert_eq!(club_mates_first(&none), vec![1, 2, 3]);
    }
}
