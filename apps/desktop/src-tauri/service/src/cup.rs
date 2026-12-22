use crate::{PlayerDivisionService, ResultError, result::walkover_if_withdrawn};
use ::entity::{r#match, player, set};
use domain::cup::{self, CupMatch, CupStanding, Entry};
use domain::score::SetScore;
use sea_orm::*;
use serde::Serialize;
use std::collections::{HashMap, HashSet};

#[derive(Debug, thiserror::Error)]
pub enum CupError {
    #[error(transparent)]
    Db(#[from] DbErr),
    #[error(transparent)]
    Result(#[from] ResultError),
    #[error("Das Cup-System ist für {min} bis {max} Spieler; gemeldet sind {0}", min = cup::MIN_PLAYERS, max = cup::MAX_PLAYERS)]
    PlayerCount(usize),
    #[error("Die laufende Runde ist noch nicht fertig gespielt")]
    RoundOpen,
    #[error("Alle {} Runden sind gespielt", cup::ROUNDS)]
    Finished,
    #[error("In der letzten Runde ist schon gespielt worden; sie lässt sich nicht mehr löschen")]
    RoundPlayed,
}

#[derive(Debug, Serialize, specta::Type)]
pub struct CupRow {
    pub standing: CupStanding,
    pub player: player::Model,
    pub partner: Option<player::Model>,
}

#[derive(Debug, Serialize, specta::Type)]
pub struct CupState {
    /// The last round drawn; 0 before the first.
    pub round: u32,
    pub rounds: u32,
    pub round_open: bool,
    pub standings: Vec<CupRow>,
}

pub struct CupService;

impl CupService {
    pub async fn state(db: &DatabaseConnection, division_id: i32) -> Result<CupState, DbErr> {
        let participants = PlayerDivisionService::participants(db, division_id).await?;
        let seeded: Vec<i32> = participants.iter().map(|p| p.player.id).collect();
        let matches = cup_matches(db, division_id).await?;
        let mut by_id: HashMap<i32, _> =
            participants.into_iter().map(|p| (p.player.id, p)).collect();
        let standings = cup::ranking(&seeded, &played(db, &matches).await?)
            .into_iter()
            .filter_map(|standing| {
                let p = by_id.remove(&standing.player_id)?;
                Some(CupRow {
                    standing,
                    player: p.player,
                    partner: p.partner,
                })
            })
            .collect();
        Ok(CupState {
            round: matches.iter().filter_map(|m| m.round).max().unwrap_or(0) as u32,
            rounds: cup::ROUNDS,
            round_open: matches.iter().any(|m| !m.done),
            standings,
        })
    }

    /// Draws the next round in one transaction: rounds 1–4 by seeding and wins, 5–6 by ranking.
    pub async fn next_round(db: &DatabaseConnection, division_id: i32) -> Result<(), CupError> {
        let txn = db.begin().await?;
        PlayerDivisionService::ensure_paired(&txn, division_id).await?;
        let participants = PlayerDivisionService::participants(&txn, division_id).await?;
        if !(cup::MIN_PLAYERS..=cup::MAX_PLAYERS).contains(&participants.len()) {
            return Err(CupError::PlayerCount(participants.len()));
        }
        let matches = cup_matches(&txn, division_id).await?;
        if matches.iter().any(|m| !m.done) {
            return Err(CupError::RoundOpen);
        }
        let round = matches.iter().filter_map(|m| m.round).max().unwrap_or(0) as u32 + 1;
        if round > cup::ROUNDS {
            return Err(CupError::Finished);
        }

        let seeded: Vec<i32> = participants.iter().map(|p| p.player.id).collect();
        let results = played(&txn, &matches).await?;
        let already: HashSet<(i32, i32)> = results
            .iter()
            .filter_map(|m| Some(cup::key(m.player1, m.player2?)))
            .collect();
        let byes: HashSet<i32> = results
            .iter()
            .filter(|m| m.player2.is_none())
            .map(|m| m.player1)
            .collect();
        let table = cup::ranking(&seeded, &results);
        let wins: HashMap<i32, u32> = table.iter().map(|s| (s.player_id, s.wins)).collect();
        let order: Vec<i32> = if round >= 5 {
            table.iter().map(|s| s.player_id).collect()
        } else {
            seeded
        };
        let entries: Vec<Entry> = order
            .iter()
            .map(|&id| Entry {
                id,
                wins: wins[&id],
                had_bye: byes.contains(&id),
            })
            .collect();

        for (player1, player2) in cup::pair_round(round, &entries, &already) {
            let created = r#match::ActiveModel {
                division_id: Set(Some(division_id)),
                match_type: Set("cup".into()),
                round: Set(Some(round as i32)),
                player1: Set(Some(player1)),
                player2: Set(player2),
                done: Set(player2.is_none()),
                winner: Set(player2.is_none().then_some(player1)),
                ..Default::default()
            }
            .insert(&txn)
            .await?;
            walkover_if_withdrawn(&txn, created).await?;
        }
        txn.commit().await?;
        Ok(())
    }

    /// Takes back the last round, as long as none of its matches has a result.
    pub async fn delete_last_round(
        db: &DatabaseConnection,
        division_id: i32,
    ) -> Result<(), CupError> {
        let txn = db.begin().await?;
        let matches = cup_matches(&txn, division_id).await?;
        let Some(round) = matches.iter().filter_map(|m| m.round).max() else {
            return Ok(());
        };
        let last: Vec<&r#match::Model> =
            matches.iter().filter(|m| m.round == Some(round)).collect();
        if last.iter().any(|m| m.done && m.player2.is_some()) {
            return Err(CupError::RoundPlayed);
        }
        r#match::Entity::delete_many()
            .filter(r#match::Column::Id.is_in(last.iter().map(|m| m.id)))
            .exec(&txn)
            .await?;
        txn.commit().await?;
        Ok(())
    }
}

async fn cup_matches(
    db: &impl ConnectionTrait,
    division_id: i32,
) -> Result<Vec<r#match::Model>, DbErr> {
    r#match::Entity::find()
        .filter(r#match::Column::DivisionId.eq(division_id))
        .filter(r#match::Column::MatchType.eq("cup"))
        .order_by_asc(r#match::Column::Id)
        .all(db)
        .await
}

/// The finished matches with their sets, for the ranking.
async fn played(
    db: &impl ConnectionTrait,
    matches: &[r#match::Model],
) -> Result<Vec<CupMatch>, DbErr> {
    let done: Vec<&r#match::Model> = matches.iter().filter(|m| m.done).collect();
    let mut sets: HashMap<i32, Vec<SetScore>> = HashMap::new();
    for s in set::Entity::find()
        .filter(set::Column::MatchId.is_in(done.iter().map(|m| m.id)))
        .order_by_asc(set::Column::SetNumber)
        .all(db)
        .await?
    {
        sets.entry(s.match_id).or_default().push(SetScore {
            player1: s.player1_score,
            player2: s.player2_score,
        });
    }
    Ok(done
        .into_iter()
        .filter_map(|m| {
            Some(CupMatch {
                player1: m.player1?,
                player2: m.player2,
                winner: m.winner?,
                sets: sets.remove(&m.id).unwrap_or_default(),
            })
        })
        .collect())
}
