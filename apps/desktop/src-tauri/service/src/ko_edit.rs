//! Changing the first round of a drawn bracket by hand, and filling an empty one.
//!
//! The matches stay the same rows, so times, tables and sheets of untouched matches survive.
//! A bracket is being set as long as one of its first-round matches is neither full nor settled;
//! a finished draw settles its byes at once, so it never looks like that.

use crate::ko::{KoError, KoService, ensure_groups_done};
use crate::result::settle_draw;
use ::entity::{r#match, player_division, set, team_game, team_lineup};
use domain::score::Side;
use sea_orm::sea_query::Expr;
use sea_orm::*;
use serde::{Deserialize, Serialize};
use std::collections::{HashMap, HashSet};

/// A place in the first round.
#[derive(Clone, Copy, Debug, Deserialize, specta::Type)]
pub struct KoSlot {
    pub match_id: i32,
    pub side: Side,
}

#[derive(Clone, Debug, Serialize, specta::Type)]
pub struct KoEditing {
    /// Players are still being put into an empty bracket; its matches wait until all are in.
    pub setting: bool,
    /// First-round matches that can no longer change: they, or what followed from them, were
    /// played or are running.
    pub locked: Vec<i32>,
    /// Whether any first-round match can still change.
    pub editable: bool,
}

impl KoService {
    pub async fn editing(db: &impl ConnectionTrait, division_id: i32) -> Result<KoEditing, DbErr> {
        let bracket = Bracket::load(db, division_id).await?;
        let first: Vec<&r#match::Model> = bracket
            .matches
            .iter()
            .filter(|m| in_first_round(m))
            .collect();
        let locked: Vec<i32> = first
            .iter()
            .filter(|m| bracket.is_locked(m))
            .map(|m| m.id)
            .collect();
        Ok(KoEditing {
            setting: first.iter().any(|m| awaits_players(m)),
            editable: locked.len() < first.len(),
            locked,
        })
    }

    /// Puts a player on a place in the first round; whoever is there takes their old one. While
    /// the bracket is being set, players also come from and (without a target) go back to the
    /// list of qualifiers. The last one placed starts the KO.
    pub async fn place(
        db: &DatabaseConnection,
        division_id: i32,
        player_id: i32,
        target: Option<KoSlot>,
    ) -> Result<(), KoError> {
        let txn = db.begin().await?;
        let mut bracket = Bracket::load(&txn, division_id).await?;
        let setting = bracket.matches.iter().any(awaits_players);
        let from = bracket.slot_of(player_id);
        let to = match target {
            Some(slot) => Some(
                bracket
                    .matches
                    .iter()
                    .position(|m| m.id == slot.match_id && in_first_round(m))
                    .map(|index| (index, slot.side))
                    .ok_or(KoError::NotInFirstRound)?,
            ),
            None => None,
        };

        for (index, _) in [from, to].into_iter().flatten() {
            if bracket.is_locked(&bracket.matches[index]) {
                return Err(KoError::Started);
            }
        }
        if setting {
            let entrants: HashSet<i32> = Self::entrants(&txn, division_id)
                .await?
                .into_iter()
                .map(|e| e.player.id)
                .collect();
            if from.is_none() && !entrants.contains(&player_id) {
                return Err(KoError::NotQualified);
            }
            bracket.swap(player_id, from, to);
            let first: Vec<&r#match::Model> = bracket
                .matches
                .iter()
                .filter(|m| in_first_round(m))
                .collect();
            let placed: HashSet<i32> = first
                .iter()
                .flat_map(|m| [m.player1, m.player2])
                .flatten()
                .collect();
            let complete = placed == entrants
                && first
                    .iter()
                    .all(|m| m.player1.is_some() || m.player2.is_some());
            // A full bracket counts as drawn, so it must not leave a qualifier out.
            if !complete && !first.iter().any(|m| awaits_players(m)) {
                return Err(if entrants.len() > first.len() * 2 {
                    KoError::BracketTooSmall
                } else {
                    KoError::QualifiersChanged
                });
            }
            for index in [from, to].into_iter().flatten().map(|(index, _)| index) {
                save(&txn, &bracket.matches[index]).await?;
            }
            if complete {
                ensure_groups_done(&txn, division_id).await?;
                settle_draw(&txn, division_id).await?;
            }
            txn.commit().await?;
            return Ok(());
        }

        let (Some(from), Some(to)) = (from, to) else {
            return Err(KoError::NotInFirstRound);
        };
        if from == to {
            return Ok(());
        }
        let before = bracket.matches.clone();
        let mut reset = HashSet::new();
        for (index, _) in [from, to] {
            bracket.reopen(index, &mut reset);
        }
        bracket.swap(player_id, Some(from), Some(to));
        if [from, to].iter().any(|(index, _)| {
            let m = &bracket.matches[*index];
            m.player1.is_none() && m.player2.is_none()
        }) {
            return Err(KoError::TwoByes);
        }
        // The match that a bye turns into a real one is played when the other one would have been.
        for (a, b) in [(from.0, to.0), (to.0, from.0)] {
            if is_pair(&before[a])
                && !is_pair(&bracket.matches[a])
                && !is_pair(&before[b])
                && is_pair(&bracket.matches[b])
            {
                bracket.matches[b].planned_at = bracket.matches[a].planned_at.take();
                bracket.matches[b].planned_table = bracket.matches[a].planned_table.take();
            }
        }

        let reset_ids: Vec<i32> = reset.iter().map(|&i| bracket.matches[i].id).collect();
        set::Entity::delete_many()
            .filter(set::Column::MatchId.is_in(reset_ids.clone()))
            .exec(&txn)
            .await?;
        team_game::Entity::delete_many()
            .filter(team_game::Column::MatchId.is_in(reset_ids))
            .exec(&txn)
            .await?;
        for (old, new) in before.iter().zip(&bracket.matches) {
            if old != new {
                save(&txn, new).await?;
            }
        }
        settle_draw(&txn, division_id).await?;
        keep_sheets(&txn, division_id, &before).await?;
        txn.commit().await?;
        Ok(())
    }
}

/// A match in the first round of the bracket for the title.
fn in_first_round(m: &r#match::Model) -> bool {
    m.match_type == "ko"
        && m.round == Some(1)
        && m.bracket.is_none()
        && !m.third_place
        && m.place.unwrap_or(1) == 1
}

/// Only while a bracket is being set by hand.
pub(crate) fn awaits_players(m: &r#match::Model) -> bool {
    in_first_round(m) && !m.done && !is_pair(m)
}

/// Whether the match belongs to a bracket that is still being set.
pub(crate) async fn is_being_set(
    db: &impl ConnectionTrait,
    m: &r#match::Model,
) -> Result<bool, DbErr> {
    if m.match_type != "ko" {
        return Ok(false);
    }
    Ok(r#match::Entity::find()
        .filter(r#match::Column::DivisionId.eq(m.division_id))
        .filter(r#match::Column::MatchType.eq("ko"))
        .filter(r#match::Column::Round.eq(1))
        .filter(r#match::Column::Done.eq(false))
        .all(db)
        .await?
        .iter()
        .any(awaits_players))
}

fn is_pair(m: &r#match::Model) -> bool {
    m.player1.is_some() && m.player2.is_some()
}

fn slot(m: &mut r#match::Model, side: Side) -> &mut Option<i32> {
    match side {
        Side::Player1 => &mut m.player1,
        Side::Player2 => &mut m.player2,
    }
}

/// Every KO match of a division, by id.
struct Bracket {
    matches: Vec<r#match::Model>,
    withdrawn: HashSet<i32>,
    /// Team matches with a game entered.
    begun: HashSet<i32>,
}

impl Bracket {
    async fn load(db: &impl ConnectionTrait, division_id: i32) -> Result<Self, DbErr> {
        let matches = r#match::Entity::find()
            .filter(r#match::Column::DivisionId.eq(division_id))
            .filter(r#match::Column::MatchType.eq("ko"))
            .order_by_asc(r#match::Column::Id)
            .all(db)
            .await?;
        let withdrawn = player_division::Entity::find()
            .filter(player_division::Column::DivisionId.eq(division_id))
            .filter(player_division::Column::Withdrawn.eq(true))
            .all(db)
            .await?
            .into_iter()
            .map(|entry| entry.player_id)
            .collect();
        let begun = team_game::Entity::find()
            .filter(team_game::Column::MatchId.is_in(matches.iter().map(|m| m.id)))
            .all(db)
            .await?
            .into_iter()
            .map(|game| game.match_id)
            .collect();
        Ok(Self {
            matches,
            withdrawn,
            begun,
        })
    }

    fn slot_of(&self, player_id: i32) -> Option<(usize, Side)> {
        self.matches.iter().enumerate().find_map(|(index, m)| {
            if !in_first_round(m) {
                None
            } else if m.player1 == Some(player_id) {
                Some((index, Side::Player1))
            } else if m.player2 == Some(player_id) {
                Some((index, Side::Player2))
            } else {
                None
            }
        })
    }

    fn swap(&mut self, player_id: i32, from: Option<(usize, Side)>, to: Option<(usize, Side)>) {
        let other =
            to.and_then(|(index, side)| slot(&mut self.matches[index], side).replace(player_id));
        if let Some((index, side)) = from
            && Some((index, side)) != to
        {
            *slot(&mut self.matches[index], side) = other;
        }
    }

    /// Decided without a game: a bye, or somebody had withdrawn.
    fn settled_itself(&self, m: &r#match::Model) -> bool {
        m.done
            && (!is_pair(m)
                || m.walkover
                    && [m.player1, m.player2]
                        .into_iter()
                        .flatten()
                        .any(|id| self.withdrawn.contains(&id) && m.winner != Some(id)))
    }

    fn targets(&self, m: &r#match::Model) -> Vec<usize> {
        [m.parent_match_id, m.loser_match_id]
            .into_iter()
            .flatten()
            .filter_map(|id| self.matches.iter().position(|t| t.id == id))
            .collect()
    }

    fn is_locked(&self, m: &r#match::Model) -> bool {
        if self.settled_itself(m) {
            return self
                .targets(m)
                .into_iter()
                .any(|index| self.is_locked(&self.matches[index]));
        }
        m.done || m.table_name.is_some() || self.begun.contains(&m.id)
    }

    /// Takes back a match that settled itself, and all that followed from it.
    fn reopen(&mut self, index: usize, reset: &mut HashSet<usize>) {
        let m = self.matches[index].clone();
        if !m.done {
            return;
        }
        for target in self.targets(&m) {
            self.reopen(target, reset);
            let next = &mut self.matches[target];
            for side in [Side::Player1, Side::Player2] {
                let taken = slot(next, side);
                if taken.is_some() && (*taken == m.player1 || *taken == m.player2) {
                    *taken = None;
                }
            }
        }
        let m = &mut self.matches[index];
        m.done = false;
        m.winner = None;
        m.walkover = false;
        m.finished_at = None;
        // It may have been called before the walkover; the table is long free for others.
        m.table_name = None;
        m.match_date = None;
        reset.insert(index);
    }
}

async fn save(txn: &DatabaseTransaction, m: &r#match::Model) -> Result<(), DbErr> {
    r#match::ActiveModel {
        id: Unchanged(m.id),
        player1: Set(m.player1),
        player2: Set(m.player2),
        done: Set(m.done),
        winner: Set(m.winner),
        walkover: Set(m.walkover),
        finished_at: Set(m.finished_at),
        table_name: Set(m.table_name.clone()),
        match_date: Set(m.match_date.clone()),
        planned_at: Set(m.planned_at.clone()),
        planned_table: Set(m.planned_table),
        ..Default::default()
    }
    .update(txn)
    .await?;
    Ok(())
}

/// A printed sheet still counts where the same two players meet; elsewhere it is printed again,
/// and a team's lineup was for another opponent.
async fn keep_sheets(
    txn: &DatabaseTransaction,
    division_id: i32,
    before: &[r#match::Model],
) -> Result<(), DbErr> {
    let after: HashMap<i32, r#match::Model> = Bracket::load(txn, division_id)
        .await?
        .matches
        .into_iter()
        .map(|m| (m.id, m))
        .collect();
    for old in before {
        let new = &after[&old.id];
        let same = (old.player1, old.player2) == (new.player1, new.player2);
        let sheet_table = old.sheet_table.clone().filter(|_| same);
        r#match::Entity::update_many()
            .col_expr(
                r#match::Column::SheetPrinted,
                Expr::value(old.sheet_printed && same),
            )
            .col_expr(r#match::Column::SheetTable, Expr::value(sheet_table))
            .filter(r#match::Column::Id.eq(old.id))
            .exec(txn)
            .await?;
        if !same {
            team_lineup::Entity::delete_many()
                .filter(team_lineup::Column::MatchId.eq(old.id))
                .exec(txn)
                .await?;
        }
    }
    Ok(())
}
