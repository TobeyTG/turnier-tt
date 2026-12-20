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
        let (sets, winner) = score::parse_result(input, win_sets_for(&txn, &m).await?)?;
        finish(&txn, m, &sets, winner, false).await?;
        txn.commit().await?;
        Ok(())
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
        finish(&txn, m, &sets, winner, true).await?;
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
    Ok(vec![won; usize::from(win_sets_for(db, m).await?)])
}

/// Scores an open match as a walkover if exactly one of its two players has withdrawn.
pub(crate) async fn walkover_if_withdrawn(
    txn: &DatabaseTransaction,
    m: r#match::Model,
) -> Result<(), ResultError> {
    let (false, Some(player1), Some(player2)) = (m.done, m.player1, m.player2) else {
        return Ok(());
    };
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
        _ => return Ok(()),
    };
    let sets = walkover_sets(txn, &m, winner).await?;
    Box::pin(finish(txn, m, &sets, winner, true)).await
}

/// Saves the sets, finishes the match, moves the KO winner on and ends the group phase.
async fn finish(
    txn: &DatabaseTransaction,
    m: r#match::Model,
    sets: &[SetScore],
    winner: Side,
    walkover: bool,
) -> Result<(), ResultError> {
    let match_id = m.id;
    let (Some(player1), Some(player2)) = (m.player1, m.player2) else {
        return Err(ResultError::MissingPlayers);
    };
    let winner_id = match winner {
        Side::Player1 => player1,
        Side::Player2 => player2,
    };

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
    finished.winner = Set(Some(winner_id));
    finished.walkover = Set(walkover);
    // Nobody played a walkover, so it starts no rest.
    finished.finished_at = Set((!walkover).then(|| {
        std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .map_or(0, |d| d.as_secs() as i64)
    }));
    finished.update(txn).await?;

    if let Some(parent_id) = m.parent_match_id {
        advance_winner(txn, parent_id, match_id, winner_id).await?;
        let loser_id = if winner_id == player1 {
            player2
        } else {
            player1
        };
        advance_semifinal_loser(txn, &m, parent_id, loser_id).await?;
    }
    if m.match_type == "group"
        && let Some(division_id) = m.division_id
    {
        end_group_phase_if_done(txn, division_id).await?;
    }

    Ok(())
}

async fn find_match(db: &impl ConnectionTrait, match_id: i32) -> Result<r#match::Model, DbErr> {
    r#match::Entity::find_by_id(match_id)
        .one(db)
        .await?
        .ok_or_else(|| DbErr::RecordNotFound(format!("No match found with id: {match_id}")))
}

async fn win_sets_for(db: &impl ConnectionTrait, m: &r#match::Model) -> Result<u8, DbErr> {
    let setting = match m.division_id {
        Some(id) => division::Entity::find_by_id(id)
            .one(db)
            .await?
            .and_then(|d| d.win_sets),
        None => None,
    };
    Ok(score::win_sets(setting, m.match_type == "ko"))
}

/// The winner of the lower-id child match takes the first slot of the next match.
async fn advance_winner(
    txn: &DatabaseTransaction,
    parent_id: i32,
    match_id: i32,
    winner_id: i32,
) -> Result<(), ResultError> {
    let parent = find_match(txn, parent_id).await?;
    if parent.done {
        return Err(ResultError::NextMatchPlayed);
    }
    let first_child = r#match::Entity::find()
        .filter(r#match::Column::ParentMatchId.eq(parent_id))
        .order_by_asc(r#match::Column::Id)
        .one(txn)
        .await?;
    let mut next: r#match::ActiveModel = parent.into();
    if first_child.is_some_and(|child| child.id == match_id) {
        next.player1 = Set(Some(winner_id));
    } else {
        next.player2 = Set(Some(winner_id));
    }
    let next = next.update(txn).await?;
    walkover_if_withdrawn(txn, next).await
}

/// The losers of the semifinals meet in the match for 3rd place, if the division plays one.
async fn advance_semifinal_loser(
    txn: &DatabaseTransaction,
    m: &r#match::Model,
    parent_id: i32,
    loser_id: i32,
) -> Result<(), ResultError> {
    let is_semifinal = find_match(txn, parent_id).await?.parent_match_id.is_none();
    let third_place = r#match::Entity::find()
        .filter(r#match::Column::DivisionId.eq(m.division_id))
        .filter(r#match::Column::ThirdPlace.eq(true))
        .one(txn)
        .await?;
    let (true, Some(third_place)) = (is_semifinal, third_place) else {
        return Ok(());
    };
    if third_place.done {
        return Err(ResultError::NextMatchPlayed);
    }
    let first_semifinal = r#match::Entity::find()
        .filter(r#match::Column::ParentMatchId.eq(parent_id))
        .order_by_asc(r#match::Column::Id)
        .one(txn)
        .await?;
    let mut next: r#match::ActiveModel = third_place.into();
    if first_semifinal.is_some_and(|semi| semi.id == m.id) {
        next.player1 = Set(Some(loser_id));
    } else {
        next.player2 = Set(Some(loser_id));
    }
    let next = next.update(txn).await?;
    walkover_if_withdrawn(txn, next).await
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
    {
        let mut active: division::ActiveModel = division.into();
        active.phase = Set(Some("ko".into()));
        active.update(txn).await?;
    }
    Ok(())
}
