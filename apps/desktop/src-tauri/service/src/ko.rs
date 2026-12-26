use crate::{PlayerDivisionService, StandingsService, entry_ttr};
use ::entity::{division, group, r#match, player, player_division};
use domain::ko::{self, Qualifier};
use rand::Rng;
use sea_orm::*;
use serde::{Deserialize, Serialize};

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize, specta::Type)]
#[serde(rename_all = "snake_case")]
pub enum KoDrawMode {
    /// Group winners on the seed positions, the others away from their group.
    Seeded,
    Random,
    /// Nobody placed yet: the players are put in by hand.
    Empty,
}

#[derive(Clone, Debug, Serialize, specta::Type)]
pub struct KoEntrant {
    pub player: player::Model,
    pub partner: Option<player::Model>,
    pub group: Option<String>,
    pub place: u32,
}

#[derive(Debug, thiserror::Error)]
pub enum KoError {
    #[error(transparent)]
    Db(#[from] DbErr),
    #[error("Die Gruppenphase ist noch nicht abgeschlossen")]
    GroupStageOpen,
    #[error("Für ein KO-System werden mindestens zwei Spieler gebraucht")]
    TooFewPlayers,
    #[error("Für ein Doppel-KO werden mindestens drei Spieler gebraucht")]
    TooFewForDoubleKo,
    #[error("Getauscht wird nur in der ersten Runde")]
    NotInFirstRound,
    #[error("Der Spieler ist nicht für die KO-Runde qualifiziert")]
    NotQualified,
    #[error(
        "Die Qualifizierten haben sich geändert. Zieh Spieler, die nicht mehr dabei sind, aus dem Baum oder leg ihn neu an."
    )]
    QualifiersChanged,
    #[error(
        "Es sind mehr Spieler qualifiziert, als der Baum Plätze hat. Bitte leg den leeren Baum neu an."
    )]
    BracketTooSmall,
    #[error("Das Spiel läuft oder ist gespielt, hier lässt sich nicht mehr tauschen")]
    Started,
    #[error("In einem Spiel stünden dann zwei Freilose")]
    TwoByes,
    #[error(transparent)]
    Result(#[from] crate::ResultError),
}

pub struct KoService;

impl KoService {
    /// Who enters the KO stage: the qualifying places of every group, or without a group stage
    /// all players of the division by seeding position and TTR.
    pub async fn entrants(
        db: &impl ConnectionTrait,
        division_id: i32,
    ) -> Result<Vec<KoEntrant>, DbErr> {
        let division = division::Entity::find_by_id(division_id)
            .one(db)
            .await?
            .ok_or_else(|| {
                DbErr::RecordNotFound(format!("No division found with id: {division_id}"))
            })?;
        let groups = group::Entity::find()
            .filter(group::Column::DivisionId.eq(division_id))
            .order_by_asc(group::Column::Id)
            .all(db)
            .await?;

        if groups.is_empty() {
            let partners = PlayerDivisionService::partners(db, division_id).await?;
            let doubles = crate::player_division::is_doubles(&division);
            let mut players: Vec<(player_division::Model, player::Model)> =
                player_division::Entity::find()
                    .filter(player_division::Column::DivisionId.eq(division_id))
                    .find_also_related(player::Entity)
                    .all(db)
                    .await?
                    .into_iter()
                    .filter_map(|(entry, player)| Some((entry, player?)))
                    // Nobody to play with yet: registered late, while the bracket is being set.
                    .filter(|(_, player)| !doubles || partners.contains_key(&player.id))
                    .collect();
            players.sort_by_key(|(entry, player)| {
                (
                    entry.set_position.unwrap_or(i32::MAX),
                    std::cmp::Reverse(entry_ttr(player, partners.get(&player.id))),
                )
            });
            return Ok(players
                .into_iter()
                .zip(1..)
                .map(|((_, player), place)| KoEntrant {
                    partner: partners.get(&player.id).cloned(),
                    player,
                    group: None,
                    place,
                })
                .collect());
        }

        let places = Ord::max(division.qualifying_places.unwrap_or(2), 1) as u32;
        // Direct qualifiers come first, without a group, so the draw seeds them ahead of the
        // group winners.
        let mut entrants: Vec<KoEntrant> = PlayerDivisionService::participants(db, division_id)
            .await?
            .into_iter()
            .filter(|p| p.direct_ko && !p.withdrawn)
            .map(|p| KoEntrant {
                player: p.player,
                partner: p.partner,
                group: None,
                place: 1,
            })
            .collect();
        for g in groups {
            for standing in StandingsService::group(db, g.id).await? {
                if standing.position <= places {
                    entrants.push(KoEntrant {
                        partner: standing.partner,
                        player: standing.player,
                        group: Some(g.name.clone()),
                        place: standing.position,
                    });
                }
            }
        }
        Ok(entrants)
    }

    /// Builds the bracket for the qualifiers, places them and resolves byes, in one transaction.
    /// An existing bracket of the division is replaced.
    pub async fn draw(
        db: &DatabaseConnection,
        division_id: i32,
        mode: KoDrawMode,
        rng: &mut impl Rng,
    ) -> Result<(), KoError> {
        let txn = db.begin().await?;
        PlayerDivisionService::ensure_paired(&txn, division_id).await?;
        ensure_groups_done(&txn, division_id).await?;

        let entrants = Self::entrants(&txn, division_id).await?;
        let division = division::Entity::find_by_id(division_id).one(&txn).await?;
        let double = division.as_ref().is_some_and(|d| d.system == "double_ko");
        if entrants.len() < 2 {
            return Err(KoError::TooFewPlayers);
        }
        if double && entrants.len() < 3 {
            return Err(KoError::TooFewForDoubleKo);
        }
        let mut group_names: Vec<&str> =
            entrants.iter().filter_map(|e| e.group.as_deref()).collect();
        group_names.dedup();
        let qualifiers: Vec<Qualifier> = entrants
            .iter()
            .map(|e| Qualifier {
                id: e.player.id,
                group: e
                    .group
                    .as_deref()
                    .and_then(|name| group_names.iter().position(|n| *n == name)),
                place: e.place,
            })
            .collect();
        let slots = match mode {
            KoDrawMode::Seeded => ko::draw_bracket(&qualifiers, rng),
            KoDrawMode::Random => {
                ko::draw_random(&qualifiers.iter().map(|q| q.id).collect::<Vec<_>>(), rng)
            }
            KoDrawMode::Empty => vec![None; ko::bracket_size(qualifiers.len())],
        };

        delete_bracket(&txn, division_id).await?;
        let levels = create_tree(&txn, division_id, slots.len(), 1).await?;
        let all_places = division.as_ref().and_then(|d| d.play_out_all_ko_places) == Some(true);
        let third_place = division.as_ref().and_then(|d| d.play_out_third_place) == Some(true);
        if double {
            let rematch = division.as_ref().is_some_and(|d| d.final_rematch);
            create_losers_bracket(&txn, division_id, &levels, rematch).await?;
        } else if all_places || third_place {
            create_placements(&txn, division_id, &levels, 1, all_places).await?;
        }
        for (index, m) in levels[0].iter().enumerate() {
            let mut active: r#match::ActiveModel = m.clone().into();
            active.player1 = Set(slots[index * 2]);
            active.player2 = Set(slots[index * 2 + 1]);
            active.update(&txn).await?;
        }
        if mode != KoDrawMode::Empty {
            crate::result::settle_draw(&txn, division_id).await?;
        }

        if let Some(division) = division {
            let mut active: division::ActiveModel = division.into();
            active.phase = Set(Some("ko".into()));
            active.update(&txn).await?;
        }
        txn.commit().await?;
        Ok(())
    }

    pub async fn delete(db: &DatabaseConnection, division_id: i32) -> Result<(), DbErr> {
        let txn = db.begin().await?;
        delete_bracket(&txn, division_id).await?;
        txn.commit().await
    }
}

pub(crate) async fn ensure_groups_done(
    db: &impl ConnectionTrait,
    division_id: i32,
) -> Result<(), KoError> {
    let open = r#match::Entity::find()
        .filter(r#match::Column::DivisionId.eq(division_id))
        .filter(r#match::Column::MatchType.eq("group"))
        .filter(r#match::Column::Done.eq(false))
        .count(db)
        .await?;
    if open > 0 {
        return Err(KoError::GroupStageOpen);
    }
    Ok(())
}

async fn delete_bracket(txn: &DatabaseTransaction, division_id: i32) -> Result<(), DbErr> {
    r#match::Entity::delete_many()
        .filter(r#match::Column::DivisionId.eq(division_id))
        .filter(r#match::Column::MatchType.eq("ko"))
        .exec(txn)
        .await?;
    Ok(())
}

/// Creates an empty bracket of `size` slots for the places from `place` on, final first, so ids
/// follow bracket order: the lower-id child of a match feeds its first slot. Returns its rounds,
/// the first round first, each in bracket order.
async fn create_tree(
    txn: &DatabaseTransaction,
    division_id: i32,
    size: usize,
    place: i32,
) -> Result<Vec<Vec<r#match::Model>>, DbErr> {
    let rounds = size.trailing_zeros() as i32;
    let new_match = |round: i32, parent: Option<i32>| r#match::ActiveModel {
        division_id: Set(Some(division_id)),
        match_type: Set("ko".into()),
        round: Set(Some(round)),
        parent_match_id: Set(parent),
        place: Set(Some(place)),
        third_place: Set(parent.is_none() && place == 3),
        done: Set(false),
        ..Default::default()
    };
    let mut levels = vec![vec![new_match(rounds, None).insert(txn).await?]];
    for round in (1..rounds).rev() {
        let mut next = Vec::with_capacity(levels[0].len() * 2);
        for parent in &levels[0] {
            for _ in 0..2 {
                next.push(new_match(round, Some(parent.id)).insert(txn).await?);
            }
        }
        levels.insert(0, next);
    }
    Ok(levels)
}

/// Turns the bracket into a double KO: the losers of the winners bracket (`levels`) play on in
/// a losers bracket, whose winner meets the winners bracket's winner in the final. In the
/// losers bracket, a round among its own players alternates with a round against the losers
/// dropping down; those come in reverse order, so two players rarely meet again at once.
async fn create_losers_bracket(
    txn: &DatabaseTransaction,
    division_id: i32,
    levels: &[Vec<r#match::Model>],
    rematch: bool,
) -> Result<(), DbErr> {
    let rounds = levels.len() as i32;
    let new_match = |bracket: &str, round: i32| r#match::ActiveModel {
        division_id: Set(Some(division_id)),
        match_type: Set("ko".into()),
        round: Set(Some(round)),
        bracket: Set(Some(bracket.into())),
        done: Set(false),
        ..Default::default()
    };
    let link = |m: &r#match::Model, parent: Option<i32>, loser: Option<i32>| {
        let mut active: r#match::ActiveModel = m.clone().into();
        if parent.is_some() {
            active.parent_match_id = Set(parent);
        }
        if loser.is_some() {
            active.loser_match_id = Set(loser);
        }
        active.update(txn)
    };

    let rematch = match rematch {
        true => Some(new_match("rematch", rounds + 2).insert(txn).await?),
        false => None,
    };
    let rematch_id = rematch.as_ref().map(|m| m.id);
    let mut final_match = new_match("final", rounds + 1);
    final_match.parent_match_id = Set(rematch_id);
    final_match.loser_match_id = Set(rematch_id);
    let final_match = final_match.insert(txn).await?;
    link(&levels[rounds as usize - 1][0], Some(final_match.id), None).await?;

    let mut round = 1;
    let mut previous = Vec::new();
    for (index, m) in levels[0].iter().enumerate() {
        if index % 2 == 0 {
            previous.push(new_match("losers", round).insert(txn).await?);
        }
        link(m, None, Some(previous[index / 2].id)).await?;
    }
    for level in &levels[1..] {
        round += 1;
        let mut drop_in = Vec::with_capacity(level.len());
        for _ in 0..level.len() {
            drop_in.push(new_match("losers", round).insert(txn).await?);
        }
        for (from, to) in previous.iter().zip(&drop_in) {
            link(from, Some(to.id), None).await?;
        }
        for (index, m) in level.iter().enumerate() {
            link(m, None, Some(drop_in[level.len() - 1 - index].id)).await?;
        }
        previous = drop_in;
        if previous.len() > 1 {
            round += 1;
            let mut among = Vec::with_capacity(previous.len() / 2);
            for _ in 0..previous.len() / 2 {
                among.push(new_match("losers", round).insert(txn).await?);
            }
            for (index, from) in previous.iter().enumerate() {
                link(from, Some(among[index / 2].id), None).await?;
            }
            previous = among;
        }
    }
    link(&previous[0], Some(final_match.id), None).await?;
    Ok(())
}

/// The losers of every round but the final play on in a bracket of their own for the places
/// below: with k matches in a round, its losers play for places `place + k` onwards. Without
/// `all`, only the semifinal losers do (the match for 3rd place).
async fn create_placements(
    txn: &DatabaseTransaction,
    division_id: i32,
    levels: &[Vec<r#match::Model>],
    place: i32,
    all: bool,
) -> Result<(), DbErr> {
    for level in &levels[..levels.len() - 1] {
        let k = level.len();
        if !all && k != 2 {
            continue;
        }
        let sub = create_tree(txn, division_id, k, place + k as i32).await?;
        for (index, m) in level.iter().enumerate() {
            let mut active: r#match::ActiveModel = m.clone().into();
            active.loser_match_id = Set(Some(sub[0][index / 2].id));
            active.update(txn).await?;
        }
        if all {
            Box::pin(create_placements(
                txn,
                division_id,
                &sub,
                place + k as i32,
                true,
            ))
            .await?;
        }
    }
    Ok(())
}
