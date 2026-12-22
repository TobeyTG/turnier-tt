use rand::Rng;
use rand::seq::{IndexedRandom, SliceRandom};

/// A player entering the KO stage. `group` is `None` without a group stage.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct Qualifier {
    pub id: i32,
    pub group: Option<usize>,
    /// 1 = group winner (or seed 1 without groups).
    pub place: u32,
}

/// Smallest power of two that holds `players` (at least 2).
pub fn bracket_size(players: usize) -> usize {
    players.max(2).next_power_of_two()
}

/// Seed number (1-based) for every slot of the first round, in bracket order:
/// size 8 gives `[1, 8, 4, 5, 2, 7, 3, 6]`, so seed k meets seed `size + 1 - k`
/// and the two best seeds can only meet in the final.
pub fn seeds_in_slot_order(size: usize) -> Vec<usize> {
    let mut order = vec![1];
    while order.len() < size {
        let n = order.len() * 2;
        order = order
            .iter()
            .flat_map(|&seed| [seed, n + 1 - seed])
            .collect();
    }
    order
}

fn slot_of_seed(size: usize) -> Vec<usize> {
    let mut slots = vec![0; size];
    for (slot, seed) in seeds_in_slot_order(size).into_iter().enumerate() {
        slots[seed - 1] = slot;
    }
    slots
}

/// Slots that stay empty because their opponent gets a bye: the opponents of the top seeds.
fn bye_slots(size: usize, players: usize) -> Vec<usize> {
    let slot_of = slot_of_seed(size);
    (0..size - players).map(|seed| slot_of[seed] ^ 1).collect()
}

/// Places qualifiers in a bracket. First places take the seed positions in order (so they get the
/// byes); everyone else is drawn into the free slot that keeps them away from players of their
/// own group for as long as possible (different half before different quarter, and so on).
/// Without groups, qualifiers are seeded in the given order.
pub fn draw_bracket(qualifiers: &[Qualifier], rng: &mut impl Rng) -> Vec<Option<i32>> {
    let size = bracket_size(qualifiers.len());
    let mut slots: Vec<Option<Qualifier>> = vec![None; size];
    let byes = bye_slots(size, qualifiers.len());
    let slot_of = slot_of_seed(size);

    let (seeded, rest): (Vec<&Qualifier>, Vec<&Qualifier>) = qualifiers
        .iter()
        .partition(|q| q.place == 1 || q.group.is_none());
    for (seed, q) in seeded.into_iter().enumerate() {
        slots[slot_of[seed]] = Some(*q);
    }

    let mut rest = rest;
    rest.sort_by_key(|q| (q.place, q.group));
    for q in rest {
        let free: Vec<usize> = (0..size)
            .filter(|s| slots[*s].is_none() && !byes.contains(s))
            .collect();
        let conflicts = |slot: usize| -> Vec<usize> {
            let mut block = 2;
            let mut result = Vec::new();
            while block <= size {
                let start = slot / block * block;
                result.push(
                    slots[start..start + block]
                        .iter()
                        .flatten()
                        .filter(|other| other.group == q.group)
                        .count(),
                );
                block *= 2;
            }
            result
        };
        let best = free
            .iter()
            .map(|&s| conflicts(s))
            .min()
            .expect("a free slot");
        let candidates: Vec<usize> = free.into_iter().filter(|&s| conflicts(s) == best).collect();
        let &slot = candidates.choose(rng).expect("a candidate");
        slots[slot] = Some(*q);
    }
    slots.into_iter().map(|q| q.map(|q| q.id)).collect()
}

/// Random draw: players in random order on the seed positions, so byes are still spread.
pub fn draw_random(players: &[i32], rng: &mut impl Rng) -> Vec<Option<i32>> {
    let mut shuffled = players.to_vec();
    shuffled.shuffle(rng);
    let qualifiers: Vec<Qualifier> = shuffled
        .into_iter()
        .map(|id| Qualifier {
            id,
            group: None,
            place: 1,
        })
        .collect();
    draw_bracket(&qualifiers, rng)
}

#[cfg(test)]
mod tests {
    use super::*;
    use rand::SeedableRng;
    use rand::rngs::StdRng;

    fn q(id: i32, group: usize, place: u32) -> Qualifier {
        Qualifier {
            id,
            group: Some(group),
            place,
        }
    }

    fn pairs(slots: &[Option<i32>]) -> Vec<(Option<i32>, Option<i32>)> {
        slots.chunks(2).map(|p| (p[0], p[1])).collect()
    }

    #[test]
    fn bracket_sizes() {
        assert_eq!(bracket_size(1), 2);
        assert_eq!(bracket_size(2), 2);
        assert_eq!(bracket_size(5), 8);
        assert_eq!(bracket_size(16), 16);
        assert_eq!(bracket_size(17), 32);
    }

    #[test]
    fn standard_seed_positions() {
        assert_eq!(seeds_in_slot_order(2), vec![1, 2]);
        assert_eq!(seeds_in_slot_order(4), vec![1, 4, 2, 3]);
        assert_eq!(seeds_in_slot_order(8), vec![1, 8, 4, 5, 2, 7, 3, 6]);
    }

    #[test]
    fn without_groups_players_are_seeded_in_order_and_top_seeds_get_byes() {
        let qualifiers: Vec<Qualifier> = (1..=6)
            .map(|id| Qualifier {
                id,
                group: None,
                place: 1,
            })
            .collect();
        let slots = draw_bracket(&qualifiers, &mut StdRng::seed_from_u64(0));
        assert_eq!(
            pairs(&slots),
            vec![
                (Some(1), None),
                (Some(4), Some(5)),
                (Some(2), None),
                (Some(3), Some(6))
            ]
        );
    }

    #[test]
    fn group_winner_and_runner_up_end_up_in_different_halves() {
        for groups in 2..=8 {
            let mut qualifiers = Vec::new();
            for g in 0..groups {
                qualifiers.push(q(g as i32 * 10 + 1, g, 1));
                qualifiers.push(q(g as i32 * 10 + 2, g, 2));
            }
            for seed in 0..20 {
                let slots = draw_bracket(&qualifiers, &mut StdRng::seed_from_u64(seed));
                let half = slots.len() / 2;
                for g in 0..groups as i32 {
                    let pos = |id: i32| slots.iter().position(|s| *s == Some(id)).unwrap();
                    assert_ne!(
                        pos(g * 10 + 1) / half,
                        pos(g * 10 + 2) / half,
                        "{groups} groups, seed {seed}"
                    );
                }
            }
        }
    }

    #[test]
    fn three_groups_of_two_get_two_byes_and_no_first_round_rematch() {
        let qualifiers = [
            q(1, 0, 1),
            q(2, 1, 1),
            q(3, 2, 1),
            q(4, 0, 2),
            q(5, 1, 2),
            q(6, 2, 2),
        ];
        for seed in 0..20 {
            let slots = draw_bracket(&qualifiers, &mut StdRng::seed_from_u64(seed));
            assert_eq!(slots.len(), 8);
            assert_eq!(slots.iter().filter(|s| s.is_none()).count(), 2);
            let group = |id: i32| qualifiers.iter().find(|q| q.id == id).unwrap().group;
            for (a, b) in pairs(&slots) {
                if let (Some(a), Some(b)) = (a, b) {
                    assert_ne!(group(a), group(b));
                }
                assert!(a.is_some() || b.is_some(), "empty first-round match");
            }
            for winner in [1, 2] {
                let pos = slots.iter().position(|s| *s == Some(winner)).unwrap();
                assert_eq!(slots[pos ^ 1], None, "top seeds get the byes");
            }
        }
    }

    #[test]
    fn random_draw_places_everyone_once() {
        let players: Vec<i32> = (1..=11).collect();
        let slots = draw_random(&players, &mut StdRng::seed_from_u64(5));
        assert_eq!(slots.len(), 16);
        let mut placed: Vec<i32> = slots.iter().flatten().copied().collect();
        placed.sort();
        assert_eq!(placed, players);
        assert!(
            pairs(&slots)
                .iter()
                .all(|(a, b)| a.is_some() || b.is_some())
        );
    }
}
