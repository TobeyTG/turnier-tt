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
            let mut players: Vec<(player_division::Model, player::Model)> =
                player_division::Entity::find()
                    .filter(player_division::Column::DivisionId.eq(division_id))
                    .find_also_related(player::Entity)
                    .all(db)
                    .await?
                    .into_iter()
                    .filter_map(|(entry, player)| Some((entry, player?)))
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
        let open_group_matches = r#match::Entity::find()
            .filter(r#match::Column::DivisionId.eq(division_id))
            .filter(r#match::Column::MatchType.eq("group"))
            .filter(r#match::Column::Done.eq(false))
            .count(&txn)
            .await?;
        if open_group_matches > 0 {
            return Err(KoError::GroupStageOpen);
        }

        let entrants = Self::entrants(&txn, division_id).await?;
        if entrants.len() < 2 {
            return Err(KoError::TooFewPlayers);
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
        };

        delete_bracket(&txn, division_id).await?;
        let first_round = create_bracket(&txn, division_id, slots.len()).await?;
        let division = division::Entity::find_by_id(division_id).one(&txn).await?;
        // With fewer than four, a semifinal is a bye and has no loser to play for 3rd.
        if entrants.len() >= 4
            && division.as_ref().and_then(|d| d.play_out_third_place) == Some(true)
        {
            r#match::ActiveModel {
                division_id: Set(Some(division_id)),
                match_type: Set("ko".into()),
                round: Set(Some(slots.len().trailing_zeros() as i32)),
                third_place: Set(true),
                done: Set(false),
                ..Default::default()
            }
            .insert(&txn)
            .await?;
        }
        for (index, m) in first_round.into_iter().enumerate() {
            let (player1, player2) = (slots[index * 2], slots[index * 2 + 1]);
            let bye_winner = player1.xor(player2);
            let mut active: r#match::ActiveModel = m.clone().into();
            active.player1 = Set(player1);
            active.player2 = Set(player2);
            if bye_winner.is_some() {
                active.done = Set(true);
                active.winner = Set(bye_winner);
            }
            active.update(&txn).await?;
            if let (Some(winner), Some(parent_id)) = (bye_winner, m.parent_match_id) {
                let parent = r#match::Entity::find_by_id(parent_id)
                    .one(&txn)
                    .await?
                    .expect("parent was just created");
                let mut parent: r#match::ActiveModel = parent.into();
                if index % 2 == 0 {
                    parent.player1 = Set(Some(winner));
                } else {
                    parent.player2 = Set(Some(winner));
                }
                parent.update(&txn).await?;
            }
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

async fn delete_bracket(txn: &DatabaseTransaction, division_id: i32) -> Result<(), DbErr> {
    r#match::Entity::delete_many()
        .filter(r#match::Column::DivisionId.eq(division_id))
        .filter(r#match::Column::MatchType.eq("ko"))
        .exec(txn)
        .await?;
    Ok(())
}

/// Creates the empty bracket level by level, final first, so ids follow bracket order:
/// the lower-id child of a match feeds its first slot. Returns the first round in bracket order.
async fn create_bracket(
    txn: &DatabaseTransaction,
    division_id: i32,
    size: usize,
) -> Result<Vec<r#match::Model>, DbErr> {
    let rounds = size.trailing_zeros() as i32;
    let new_match = |round: i32, parent: Option<i32>| r#match::ActiveModel {
        division_id: Set(Some(division_id)),
        match_type: Set("ko".into()),
        round: Set(Some(round)),
        parent_match_id: Set(parent),
        done: Set(false),
        ..Default::default()
    };
    let mut level = vec![new_match(rounds, None).insert(txn).await?];
    for round in (1..rounds).rev() {
        let mut next = Vec::with_capacity(level.len() * 2);
        for parent in &level {
            for _ in 0..2 {
                next.push(new_match(round, Some(parent.id)).insert(txn).await?);
            }
        }
        level = next;
    }
    Ok(level)
}
