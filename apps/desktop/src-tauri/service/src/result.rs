use crate::ko_edit::is_being_set;
use ::entity::{division, r#match, player_division, set};
use domain::score::{self, ScoreError, SetScore, Side};
use sea_orm::*;
use serde::Serialize;

#[derive(Debug, thiserror::Error)]
pub enum ResultError {
    #[error(transparent)]
    Db(#[from] DbErr),
    #[error(transparent)]
    Score(#[from] ScoreError),
    #[error("Das Spiel hat noch keine zwei Spieler")]
    MissingPlayers,
    #[error("Der Spieler ist in dieser Spielklasse nicht gemeldet")]
    NotRegistered,
    #[error("Das Folgespiel ist bereits gespielt, das Ergebnis kann nicht mehr geändert werden")]
    NextMatchPlayed,
    #[error("Ein Mannschaftskampf wird Spiel für Spiel im Spielbericht eingetragen")]
    TeamMatch,
    #[error("Der KO-Baum ist noch nicht fertig gesetzt")]
    BracketNotSet,
}

#[derive(Debug, Serialize, specta::Type)]
pub struct ResultPreview {
    pub sets: Vec<SetScore>,
    pub winner: Option<Side>,
    pub max_sets: u8,
    pub error: Option<String>,
}

pub struct ResultService;

impl ResultService {
    pub async fn preview(
        db: &DatabaseConnection,
        match_id: i32,
        input: &str,
    ) -> Result<ResultPreview, DbErr> {
        let win_sets = win_sets_for(db, &find_match(db, match_id).await?).await?;
        let max_sets = win_sets * 2 - 1;
        Ok(match score::parse_sets(input, win_sets) {
            Ok(sheet) => ResultPreview {
                sets: sheet.sets,
                winner: sheet.winner,
                max_sets,
                error: None,
            },
            Err(err) => ResultPreview {
                sets: Vec::new(),
                winner: None,
                max_sets,
                error: Some(err.to_string()),
            },
        })
    }

    /// Saves the sets, finishes the match, moves the KO winner on and ends the group phase,
    /// all in one transaction.
    pub async fn enter_result(
        db: &DatabaseConnection,
        match_id: i32,
        input: &str,
    ) -> Result<(), ResultError> {
        let txn = db.begin().await?;
        let m = find_match(&txn, match_id).await?;
        if let Some(id) = m.division_id
            && division::Entity::find_by_id(id)
                .one(&txn)
                .await?
                .is_some_and(|d| d.team_system.is_some())
        {
            return Err(ResultError::TeamMatch);
        }
        let (sets, winner) = score::parse_result(input, win_sets_for(&txn, &m).await?)?;
        finish(&txn, m, &sets, Some(winner), false).await?;
        txn.commit().await?;
        Ok(())
    }

    /// A result reported from outside (self-scoring): entered only while the match is still open,
    /// so the desk's own entry wins. Returns whether it was entered.
    pub async fn enter_open_result(
        db: &DatabaseConnection,
        match_id: i32,
        input: &str,
    ) -> Result<bool, ResultError> {
        match r#match::Entity::find_by_id(match_id).one(db).await? {
            Some(m) if !m.done => {
                Self::enter_result(db, match_id, input).await?;
                Ok(true)
            }
            _ => Ok(false),
        }
    }

    /// The other player did not play: the match counts as won with the minimum sets at 11:0.
    pub async fn enter_walkover(
        db: &DatabaseConnection,
        match_id: i32,
        winner: Side,
    ) -> Result<(), ResultError> {
        let txn = db.begin().await?;
        let m = find_match(&txn, match_id).await?;
        let sets = walkover_sets(&txn, &m, winner).await?;
        finish(&txn, m, &sets, Some(winner), true).await?;
        txn.commit().await?;
        Ok(())
    }

    /// The player withdrew (injury): every open match of theirs in the division is lost by
    /// walkover now, and every match they would still reach later. Cannot be undone.
    pub async fn withdraw(
        db: &DatabaseConnection,
        division_id: i32,
        player_id: i32,
    ) -> Result<(), ResultError> {
        let txn = db.begin().await?;
        let entry = player_division::Entity::find()
            .filter(player_division::Column::DivisionId.eq(division_id))
            .filter(player_division::Column::PlayerId.eq(player_id))
            .one(&txn)
            .await?
            .ok_or(ResultError::NotRegistered)?;
        let mut active: player_division::ActiveModel = entry.into();
        active.withdrawn = Set(true);
        active.update(&txn).await?;

        let open = r#match::Entity::find()
            .filter(r#match::Column::DivisionId.eq(division_id))
            .filter(r#match::Column::Done.eq(false))
            .filter(
                Condition::any()
                    .add(r#match::Column::Player1.eq(player_id))
                    .add(r#match::Column::Player2.eq(player_id)),
            )
            .order_by_asc(r#match::Column::Id)
            .all(&txn)
            .await?;
        for m in open {
            // Reload: an earlier walkover may have moved someone into this match.
            let m = find_match(&txn, m.id).await?;
            walkover_if_withdrawn(&txn, m).await?;
        }
        txn.commit().await?;
        Ok(())
    }
}

async fn walkover_sets(
    db: &impl ConnectionTrait,
    m: &r#match::Model,
    winner: Side,
) -> Result<Vec<SetScore>, DbErr> {
    let won = match winner {
        Side::Player1 => SetScore {
            player1: 11,
            player2: 0,
        },
        Side::Player2 => SetScore {
            player1: 0,
            player2: 11,
        },
    };
    let division = match m.division_id {
        Some(id) => division::Entity::find_by_id(id).one(db).await?,
        None => None,
    };
    // A team match given up counts with every game the system can give the winner (WO E 3.2).
    if let Some(system) = division.as_ref().and_then(|d| d.team_system.as_deref()) {
        let games = domain::team::slots(system, 4, 4).len();
        let sets = i32::from(win_sets_for(db, m).await?);
        let game = match winner {
            Side::Player1 => SetScore {
                player1: sets,
                player2: 0,
            },
            Side::Player2 => SetScore {
                player1: 0,
                player2: sets,
            },
        };
        return Ok(vec![game; domain::team::win_point(games) as usize]);
    }
    Ok(vec![won; usize::from(win_sets_for(db, m).await?)])
}

/// Scores an open match as a walkover if one of its players has withdrawn. If both have, nobody
/// wins it: it counts for neither, and in the KO the next match gets a bye.
pub(crate) async fn walkover_if_withdrawn(
    txn: &DatabaseTransaction,
    m: r#match::Model,
) -> Result<(), ResultError> {
    let (false, Some(player1), Some(player2)) = (m.done, m.player1, m.player2) else {
        return Ok(());
    };
    if is_being_set(txn, &m).await? {
        return Ok(());
    }
    let withdrawn: Vec<i32> = player_division::Entity::find()
        .filter(player_division::Column::DivisionId.eq(m.division_id))
        .filter(player_division::Column::Withdrawn.eq(true))
        .filter(player_division::Column::PlayerId.is_in([player1, player2]))
        .all(txn)
        .await?
        .into_iter()
        .map(|entry| entry.player_id)
        .collect();
    let winner = match (withdrawn.contains(&player1), withdrawn.contains(&player2)) {
        (true, false) => Side::Player2,
        (false, true) => Side::Player1,
        (true, true) => {
            let (ko, division_id) = (m.match_type == "ko", m.division_id);
            Box::pin(finish(txn, m, &[], None, true)).await?;
            if let (true, Some(division_id)) = (ko, division_id) {
                Box::pin(settle_byes(txn, division_id)).await?;
            }
            return Ok(());
        }
        _ => return Ok(()),
    };
    let sets = walkover_sets(txn, &m, winner).await?;
    Box::pin(finish(txn, m, &sets, Some(winner), true)).await
}

/// Saves the sets, finishes the match, moves the KO winner on and ends the group phase.
/// `winner` is `None` only for a drawn team match in a group.
pub(crate) async fn finish(
    txn: &DatabaseTransaction,
    m: r#match::Model,
    sets: &[SetScore],
    winner: Option<Side>,
    walkover: bool,
) -> Result<(), ResultError> {
    let match_id = m.id;
    let (Some(player1), Some(player2)) = (m.player1, m.player2) else {
        return Err(ResultError::MissingPlayers);
    };
    if is_being_set(txn, &m).await? {
        return Err(ResultError::BracketNotSet);
    }
    let winner_id = winner.map(|side| match side {
        Side::Player1 => player1,
        Side::Player2 => player2,
    });

    set::Entity::delete_many()
        .filter(set::Column::MatchId.eq(match_id))
        .exec(txn)
        .await?;
    set::Entity::insert_many(sets.iter().zip(1..).map(|(s, number)| set::ActiveModel {
        match_id: Set(match_id),
        set_number: Set(number),
        player1_score: Set(s.player1),
        player2_score: Set(s.player2),
        ..Default::default()
    }))
    .exec(txn)
    .await?;

    let mut finished: r#match::ActiveModel = m.clone().into();
    finished.done = Set(true);
    finished.winner = Set(winner_id);
    finished.walkover = Set(walkover);
    // Nobody played a walkover, so it starts no rest.
    finished.finished_at = Set((!walkover).then(|| {
        std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .map_or(0, |d| d.as_secs() as i64)
    }));
    finished.update(txn).await?;

    // The Endrunde's copy of this match (same player order) follows every correction.
    for copy in r#match::Entity::find()
        .filter(r#match::Column::CarriedFrom.eq(match_id))
        .all(txn)
        .await?
    {
        Box::pin(finish(txn, copy, sets, winner, walkover)).await?;
    }

    let Some(winner_id) = winner_id else {
        if m.match_type == "group"
            && let Some(division_id) = m.division_id
        {
            end_group_phase_if_done(txn, division_id).await?;
        }
        return Ok(());
    };
    let is_final = m.bracket.as_deref() == Some("final");
    if is_final {
        reset_rematch(txn, &m).await?;
    }
    // Both players move on before a walkover in one of the next matches settles more of the
    // bracket: a loser still on the way would find their match decided without them.
    let mut next = Vec::new();
    if let Some(parent_id) = m.parent_match_id
        && advance_winner(txn, parent_id, match_id, winner_id).await?
    {
        next.push(parent_id);
    }
    let loser_id = if winner_id == player1 {
        player2
    } else {
        player1
    };
    // The winner of the winners bracket (first slot) has lost no match yet: no rematch needed.
    if !(is_final && winner_id == player1)
        && let Some(target_id) = m.loser_match_id
        && advance_loser(txn, target_id, match_id, loser_id).await?
    {
        next.push(target_id);
    }
    for id in next {
        let next = find_match(txn, id).await?;
        walkover_if_withdrawn(txn, next).await?;
    }
    if m.match_type == "ko"
        && let Some(division_id) = m.division_id
    {
        settle_byes(txn, division_id).await?;
    }
    if m.match_type == "group"
        && let Some(division_id) = m.division_id
    {
        end_group_phase_if_done(txn, division_id).await?;
    }

    Ok(())
}

pub(crate) async fn find_match(
    db: &impl ConnectionTrait,
    match_id: i32,
) -> Result<r#match::Model, DbErr> {
    r#match::Entity::find_by_id(match_id)
        .one(db)
        .await?
        .ok_or_else(|| DbErr::RecordNotFound(format!("No match found with id: {match_id}")))
}

pub(crate) async fn win_sets_for(
    db: &impl ConnectionTrait,
    m: &r#match::Model,
) -> Result<u8, DbErr> {
    let setting = match m.division_id {
        Some(id) => division::Entity::find_by_id(id)
            .one(db)
            .await?
            .and_then(|d| d.win_sets),
        None => None,
    };
    Ok(score::win_sets(setting, m.match_type == "ko"))
}

/// Which slot of `target` the winner (or loser) of `feeder` takes: winners before losers, each
/// in id order. So the lower-id child of a bracket match fills the first slot, and in a double
/// KO the winner coming up the losers bracket meets the loser dropping down from the winners.
async fn first_slot(
    txn: &DatabaseTransaction,
    target_id: i32,
    feeder_id: i32,
    loser: bool,
) -> Result<bool, DbErr> {
    let feeders = r#match::Entity::find()
        .filter(
            Condition::any()
                .add(r#match::Column::ParentMatchId.eq(target_id))
                .add(r#match::Column::LoserMatchId.eq(target_id)),
        )
        .order_by_asc(r#match::Column::Id)
        .all(txn)
        .await?;
    let first = feeders
        .iter()
        .find(|f| f.parent_match_id == Some(target_id))
        .map(|f| (f.id, false))
        .or_else(|| feeders.first().map(|f| (f.id, true)));
    Ok(first == Some((feeder_id, loser)))
}

/// The match with this player in a slot. A sheet printed with somebody else no longer counts.
fn with_player(m: r#match::Model, first: bool, player_id: i32) -> r#match::ActiveModel {
    let before = if first { m.player1 } else { m.player2 };
    let mut next: r#match::ActiveModel = m.into();
    if before != Some(player_id) {
        next.sheet_printed = Set(false);
    }
    if first {
        next.player1 = Set(Some(player_id));
    } else {
        next.player2 = Set(Some(player_id));
    }
    next
}

/// Puts the winner into the next match. Returns whether that match is still to be played.
async fn advance_winner(
    txn: &DatabaseTransaction,
    parent_id: i32,
    match_id: i32,
    winner_id: i32,
) -> Result<bool, ResultError> {
    let parent = find_match(txn, parent_id).await?;
    let first = first_slot(txn, parent_id, match_id, false).await?;
    if parent.done {
        // A correction that keeps the winner only fixes the sets.
        let slot = if first {
            parent.player1
        } else {
            parent.player2
        };
        if slot == Some(winner_id) {
            return Ok(false);
        }
        return Err(ResultError::NextMatchPlayed);
    }
    with_player(parent, first, winner_id).update(txn).await?;
    Ok(true)
}

/// The loser plays on, if the bracket has a match for them: for the places below, or in the
/// losers bracket of a double KO. Returns whether that match is still to be played.
async fn advance_loser(
    txn: &DatabaseTransaction,
    target_id: i32,
    match_id: i32,
    loser_id: i32,
) -> Result<bool, ResultError> {
    let target = find_match(txn, target_id).await?;
    let first = first_slot(txn, target_id, match_id, true).await?;
    if target.done {
        let slot = if first {
            target.player1
        } else {
            target.player2
        };
        if slot == Some(loser_id) {
            return Ok(false);
        }
        return Err(ResultError::NextMatchPlayed);
    }
    with_player(target, first, loser_id).update(txn).await?;
    Ok(true)
}

/// The double KO's rematch waits empty until the final is decided, also when the final is
/// corrected; once the rematch has a result, the final stays as it is.
async fn reset_rematch(
    txn: &DatabaseTransaction,
    final_match: &r#match::Model,
) -> Result<(), ResultError> {
    let Some(rematch_id) = final_match.parent_match_id else {
        return Ok(());
    };
    let rematch = find_match(txn, rematch_id).await?;
    let played = set::Entity::find()
        .filter(set::Column::MatchId.eq(rematch_id))
        .count(txn)
        .await?
        > 0;
    if played {
        return Err(ResultError::NextMatchPlayed);
    }
    let mut empty: r#match::ActiveModel = rematch.into();
    empty.player1 = Set(None);
    empty.player2 = Set(None);
    empty.winner = Set(None);
    empty.done = Set(false);
    empty.sheet_printed = Set(false);
    empty.update(txn).await?;
    Ok(())
}

/// Once all players are in the first round: byes move on, and a qualifier who withdrew keeps
/// their place in the draw while the opponent goes on kampflos.
pub(crate) async fn settle_draw(
    txn: &DatabaseTransaction,
    division_id: i32,
) -> Result<(), ResultError> {
    settle_byes(txn, division_id).await?;
    let open = r#match::Entity::find()
        .filter(r#match::Column::DivisionId.eq(division_id))
        .filter(r#match::Column::MatchType.eq("ko"))
        .filter(r#match::Column::Done.eq(false))
        .order_by_asc(r#match::Column::Id)
        .all(txn)
        .await?;
    for m in open {
        // Reload: an earlier walkover may have moved someone into this match.
        let m = find_match(txn, m.id).await?;
        walkover_if_withdrawn(txn, m).await?;
    }
    settle_byes(txn, division_id).await
}

/// Settles KO matches that can no longer get two players: once every match feeding one is done
/// (first-round matches have none), its one player moves on without playing, or it ends with
/// nobody. That covers the byes of the draw and the holes they leave in placement brackets.
pub(crate) async fn settle_byes(
    txn: &DatabaseTransaction,
    division_id: i32,
) -> Result<(), ResultError> {
    // ponytail: rescans the bracket after every settled match; fine for the sizes tournaments use.
    loop {
        let ko = r#match::Entity::find()
            .filter(r#match::Column::DivisionId.eq(division_id))
            .filter(r#match::Column::MatchType.eq("ko"))
            .all(txn)
            .await?;
        let stuck = ko.iter().find(|m| {
            !m.done
                && (m.player1.is_none() || m.player2.is_none())
                && ko
                    .iter()
                    .filter(|f| f.parent_match_id == Some(m.id) || f.loser_match_id == Some(m.id))
                    .all(|f| f.done)
        });
        let Some(m) = stuck.cloned() else {
            return Ok(());
        };
        let winner = m.player1.or(m.player2);
        let mut active: r#match::ActiveModel = m.clone().into();
        active.done = Set(true);
        active.winner = Set(winner);
        active.update(txn).await?;
        if let (Some(winner), Some(parent_id)) = (winner, m.parent_match_id) {
            advance_winner(txn, parent_id, m.id, winner).await?;
            let next = find_match(txn, parent_id).await?;
            Box::pin(walkover_if_withdrawn(txn, next)).await?;
        }
    }
}

async fn end_group_phase_if_done(txn: &DatabaseTransaction, division_id: i32) -> Result<(), DbErr> {
    let open = r#match::Entity::find()
        .filter(r#match::Column::DivisionId.eq(division_id))
        .filter(r#match::Column::MatchType.eq("group"))
        .filter(r#match::Column::Done.eq(false))
        .count(txn)
        .await?;
    if open == 0
        && let Some(division) = division::Entity::find_by_id(division_id).one(txn).await?
        && division.system != "groups"
    {
        let mut active: division::ActiveModel = division.into();
        active.phase = Set(Some("ko".into()));
        active.update(txn).await?;
    }
    Ok(())
}
