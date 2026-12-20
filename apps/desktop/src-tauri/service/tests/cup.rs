mod common;

use ::entity::r#match;
use common::*;
use sea_orm::*;
use service::{CupError, CupService, ResultService};
use std::collections::HashSet;

async fn cup_division(db: &DatabaseConnection, players: i32) -> i32 {
    let division = add_division(db, None).await;
    for i in 0..players {
        let p = add_player_with_club(db, &format!("P{i}"), &format!("C{i}"), 2000 - i * 10).await;
        enroll(db, p, division).await;
    }
    division
}

async fn round_matches(db: &DatabaseConnection, division: i32, round: i32) -> Vec<r#match::Model> {
    r#match::Entity::find()
        .filter(r#match::Column::DivisionId.eq(division))
        .filter(r#match::Column::Round.eq(round))
        .all(db)
        .await
        .unwrap()
}

/// Plays a full Cup, the lower id always winning; returns every pairing and bye.
async fn play_cup(db: &DatabaseConnection, division: i32) -> (Vec<(i32, i32)>, Vec<i32>) {
    let (mut pairs, mut byes) = (Vec::new(), Vec::new());
    for round in 1..=6 {
        CupService::next_round(db, division).await.unwrap();
        for m in round_matches(db, division, round).await {
            let (a, b) = (m.player1.unwrap(), m.player2);
            let Some(b) = b else {
                assert!(m.done, "a bye is a win right away");
                byes.push(a);
                continue;
            };
            pairs.push((Ord::min(a, b), Ord::max(a, b)));
            let input = if a < b { "5 5 5" } else { "-5 -5 -5" };
            ResultService::enter_result(db, m.id, input).await.unwrap();
        }
    }
    (pairs, byes)
}

#[tokio::test]
async fn six_rounds_without_rematches_and_one_bye_each_at_most() {
    let db = db().await;
    let division = cup_division(&db, 9).await;
    let (pairs, byes) = play_cup(&db, division).await;
    assert_eq!(pairs.len(), 6 * 4);
    assert_eq!(
        pairs.iter().collect::<HashSet<_>>().len(),
        pairs.len(),
        "no rematch"
    );
    assert_eq!(byes.len(), 6);
    assert_eq!(
        byes.iter().collect::<HashSet<_>>().len(),
        6,
        "at most one bye per player"
    );

    let err = CupService::next_round(&db, division).await.unwrap_err();
    assert!(matches!(err, CupError::Finished));
    let state = CupService::state(&db, division).await.unwrap();
    assert_eq!((state.round, state.round_open), (6, false));
    let wins: u32 = state.standings.iter().map(|r| r.standing.wins).sum();
    assert_eq!(wins, 6 * 5, "every match and bye is one win");
    assert!(
        state
            .standings
            .windows(2)
            .all(|w| w[0].standing.wins >= w[1].standing.wins)
    );
}

#[tokio::test]
async fn the_next_round_waits_and_a_fresh_round_can_be_taken_back() {
    let db = db().await;
    let division = cup_division(&db, 10).await;
    CupService::next_round(&db, division).await.unwrap();
    let first = round_matches(&db, division, 1).await;
    assert_eq!(first.len(), 5);
    assert!(matches!(
        CupService::next_round(&db, division).await.unwrap_err(),
        CupError::RoundOpen
    ));

    CupService::delete_last_round(&db, division).await.unwrap();
    assert!(round_matches(&db, division, 1).await.is_empty());
    CupService::next_round(&db, division).await.unwrap();
    let m = &round_matches(&db, division, 1).await[0];
    ResultService::enter_result(&db, m.id, "5 5 5")
        .await
        .unwrap();
    assert!(matches!(
        CupService::delete_last_round(&db, division)
            .await
            .unwrap_err(),
        CupError::RoundPlayed
    ));
}

#[tokio::test]
async fn refuses_too_few_players() {
    let db = db().await;
    let division = cup_division(&db, 8).await;
    let err = CupService::next_round(&db, division).await.unwrap_err();
    assert_eq!(
        err.to_string(),
        "Das Cup-System ist für 9 bis 16 Spieler; gemeldet sind 8"
    );
}
