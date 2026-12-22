mod common;

use common::*;
use service::{MatchService, ResultError, ResultService};

#[tokio::test]
async fn group_result_saves_sets_and_ends_group_phase_after_last_match() {
    let db = db().await;
    let division = add_division(&db, Some(3)).await;
    let (a, b, c) = (
        add_player(&db, "A").await,
        add_player(&db, "B").await,
        add_player(&db, "C").await,
    );
    let first = add_match(&db, division, "group", (Some(a), Some(b)), None).await;
    let second = add_match(&db, division, "group", (Some(a), Some(c)), None).await;

    ResultService::enter_result(&db, first, "4 -5 9 3")
        .await
        .unwrap();
    let m = get_match(&db, first).await;
    assert!(m.done);
    assert_eq!(m.winner, Some(a));
    assert_eq!(
        sets_of(&db, first).await,
        vec![(11, 4), (5, 11), (11, 9), (11, 3)]
    );
    assert_eq!(phase(&db, division).await.as_deref(), Some("group"));
    assert!(
        m.finished_at.is_some(),
        "played matches record when they ended"
    );

    ResultService::enter_result(&db, second, "-1 -2 -3")
        .await
        .unwrap();
    assert_eq!(get_match(&db, second).await.winner, Some(c));
    assert_eq!(phase(&db, division).await.as_deref(), Some("ko"));
}

#[tokio::test]
async fn correcting_a_result_replaces_the_sets() {
    let db = db().await;
    let division = add_division(&db, None).await;
    let (a, b) = (add_player(&db, "A").await, add_player(&db, "B").await);
    let m = add_match(&db, division, "group", (Some(a), Some(b)), None).await;

    ResultService::enter_result(&db, m, "1 2 3").await.unwrap();
    ResultService::enter_result(&db, m, "-1 -2 -3")
        .await
        .unwrap();
    assert_eq!(sets_of(&db, m).await, vec![(1, 11), (2, 11), (3, 11)]);
    assert_eq!(get_match(&db, m).await.winner, Some(b));
}

#[tokio::test]
async fn invalid_result_writes_nothing() {
    let db = db().await;
    let division = add_division(&db, Some(4)).await;
    let (a, b) = (add_player(&db, "A").await, add_player(&db, "B").await);
    let m = add_match(&db, division, "group", (Some(a), Some(b)), None).await;

    let err = ResultService::enter_result(&db, m, "1 2 3")
        .await
        .unwrap_err();
    assert!(matches!(err, ResultError::Score(_)));
    assert!(!get_match(&db, m).await.done);
    assert!(sets_of(&db, m).await.is_empty());
}

#[tokio::test]
async fn ko_winner_moves_into_a_fixed_slot_and_corrections_replace_it() {
    let db = db().await;
    let division = add_division(&db, Some(3)).await;
    let (a, b, c, d) = (
        add_player(&db, "A").await,
        add_player(&db, "B").await,
        add_player(&db, "C").await,
        add_player(&db, "D").await,
    );
    let final_ = add_match(&db, division, "ko", (None, None), None).await;
    let semi1 = add_match(&db, division, "ko", (Some(a), Some(b)), Some(final_)).await;
    let semi2 = add_match(&db, division, "ko", (Some(c), Some(d)), Some(final_)).await;

    ResultService::enter_result(&db, semi2, "1 2 3")
        .await
        .unwrap();
    let f = get_match(&db, final_).await;
    assert_eq!((f.player1, f.player2), (None, Some(c)));

    ResultService::enter_result(&db, semi2, "-1 -2 -3")
        .await
        .unwrap();
    ResultService::enter_result(&db, semi1, "1 2 3")
        .await
        .unwrap();
    let f = get_match(&db, final_).await;
    assert_eq!((f.player1, f.player2), (Some(a), Some(d)));
    assert_eq!(phase(&db, division).await.as_deref(), Some("group"));
}

#[tokio::test]
async fn ko_result_cannot_change_once_the_next_match_is_played() {
    let db = db().await;
    let division = add_division(&db, Some(3)).await;
    let (a, b, c, d) = (
        add_player(&db, "A").await,
        add_player(&db, "B").await,
        add_player(&db, "C").await,
        add_player(&db, "D").await,
    );
    let final_ = add_match(&db, division, "ko", (None, None), None).await;
    let semi1 = add_match(&db, division, "ko", (Some(a), Some(b)), Some(final_)).await;
    let semi2 = add_match(&db, division, "ko", (Some(c), Some(d)), Some(final_)).await;
    ResultService::enter_result(&db, semi1, "1 2 3")
        .await
        .unwrap();
    ResultService::enter_result(&db, semi2, "1 2 3")
        .await
        .unwrap();
    ResultService::enter_result(&db, final_, "1 2 3")
        .await
        .unwrap();

    let err = ResultService::enter_result(&db, semi1, "-1 -2 -3")
        .await
        .unwrap_err();
    assert!(matches!(err, ResultError::NextMatchPlayed));
    assert_eq!(get_match(&db, semi1).await.winner, Some(a));
    assert_eq!(sets_of(&db, semi1).await, vec![(11, 1), (11, 2), (11, 3)]);

    ResultService::enter_result(&db, semi1, "1 2 -9 4")
        .await
        .unwrap();
    assert_eq!(
        sets_of(&db, semi1).await.len(),
        4,
        "a typo is fixed when the winner stays"
    );
    assert!(get_match(&db, final_).await.done);
}

#[tokio::test]
async fn match_without_both_players_is_rejected() {
    let db = db().await;
    let division = add_division(&db, None).await;
    let a = add_player(&db, "A").await;
    let m = add_match(&db, division, "ko", (Some(a), None), None).await;
    let err = ResultService::enter_result(&db, m, "1 2 3")
        .await
        .unwrap_err();
    assert!(matches!(err, ResultError::MissingPlayers));
}

#[tokio::test]
async fn a_table_takes_one_open_match_at_a_time() {
    let db = db().await;
    let division = add_division(&db, None).await;
    let (a, b, c) = (
        add_player(&db, "A").await,
        add_player(&db, "B").await,
        add_player(&db, "C").await,
    );
    let first = add_match(&db, division, "group", (Some(a), Some(b)), None).await;
    let second = add_match(&db, division, "group", (Some(a), Some(c)), None).await;
    let empty = add_match(&db, division, "ko", (Some(a), None), None).await;

    MatchService::assign_table(&db, first, Some("1".into()))
        .await
        .unwrap();
    let called = get_match(&db, first).await;
    assert_eq!(called.table_name.as_deref(), Some("1"));
    assert!(called.match_date.is_some());

    let busy = MatchService::assign_table(&db, second, Some("1".into()))
        .await
        .unwrap_err();
    assert!(busy.to_string().contains("belegt"));
    assert!(
        MatchService::assign_table(&db, empty, Some("2".into()))
            .await
            .is_err()
    );

    ResultService::enter_result(&db, first, "1 2 3")
        .await
        .unwrap();
    MatchService::assign_table(&db, second, Some("1".into()))
        .await
        .unwrap();
    MatchService::assign_table(&db, second, None).await.unwrap();
    let freed = get_match(&db, second).await;
    assert_eq!((freed.table_name, freed.match_date), (None, None));
}

#[tokio::test]
async fn walkover_wins_with_the_minimum_sets_and_moves_the_winner_on() {
    let db = db().await;
    let division = add_division(&db, Some(34)).await;
    let (a, b, c) = (
        add_player(&db, "A").await,
        add_player(&db, "B").await,
        add_player(&db, "C").await,
    );
    let group = add_match(&db, division, "group", (Some(a), Some(b)), None).await;
    let final_ = add_match(&db, division, "ko", (None, Some(c)), None).await;
    let semi = add_match(&db, division, "ko", (Some(a), Some(b)), Some(final_)).await;

    ResultService::enter_walkover(&db, group, service::Side::Player2)
        .await
        .unwrap();
    let m = get_match(&db, group).await;
    assert!(m.done && m.walkover);
    assert_eq!(m.finished_at, None, "a walkover starts no rest");
    assert_eq!(m.winner, Some(b));
    assert_eq!(
        sets_of(&db, group).await,
        vec![(0, 11); 3],
        "3 win sets in groups"
    );

    ResultService::enter_walkover(&db, semi, service::Side::Player1)
        .await
        .unwrap();
    assert_eq!(
        sets_of(&db, semi).await,
        vec![(11, 0); 4],
        "4 win sets in the KO"
    );
    assert_eq!(get_match(&db, final_).await.player1, Some(a));

    // A real result afterwards replaces the walkover.
    ResultService::enter_result(&db, group, "5 5 5")
        .await
        .unwrap();
    assert!(!get_match(&db, group).await.walkover);
}

#[tokio::test]
async fn a_withdrawn_player_loses_open_matches_and_later_ones_by_walkover() {
    let db = db().await;
    let division = add_division(&db, None).await;
    let (a, b, c, d) = (
        add_player(&db, "A").await,
        add_player(&db, "B").await,
        add_player(&db, "C").await,
        add_player(&db, "D").await,
    );
    for p in [a, b, c, d] {
        enroll(&db, p, division).await;
    }
    let played = add_match(&db, division, "group", (Some(a), Some(b)), None).await;
    ResultService::enter_result(&db, played, "1 2 3")
        .await
        .unwrap();
    let open = add_match(&db, division, "group", (Some(c), Some(a)), None).await;
    let final_ = add_match(&db, division, "ko", (None, Some(a)), None).await;
    let semi = add_match(&db, division, "ko", (Some(c), Some(d)), Some(final_)).await;

    ResultService::withdraw(&db, division, a).await.unwrap();
    assert_eq!(
        get_match(&db, played).await.winner,
        Some(a),
        "played results stay"
    );
    let open = get_match(&db, open).await;
    assert!(open.walkover);
    assert_eq!(open.winner, Some(c));
    assert!(!get_match(&db, final_).await.done, "no opponent yet");

    ResultService::enter_result(&db, semi, "1 2 3")
        .await
        .unwrap();
    let final_ = get_match(&db, final_).await;
    assert!(final_.done && final_.walkover);
    assert_eq!(final_.winner, Some(c));
}

#[tokio::test]
async fn a_self_reported_result_is_entered_only_while_the_match_is_open() {
    let db = db().await;
    let division = add_division(&db, Some(3)).await;
    let (a, b) = (add_player(&db, "A").await, add_player(&db, "B").await);
    let m = add_match(&db, division, "group", (Some(a), Some(b)), None).await;

    let entered = ResultService::enter_open_result(&db, m, "11:7 9:11 11:4 11:8")
        .await
        .unwrap();
    assert!(entered);
    assert_eq!(get_match(&db, m).await.winner, Some(a));
    assert_eq!(sets_of(&db, m).await[1], (9, 11));

    let again = ResultService::enter_open_result(&db, m, "3:11 3:11 3:11")
        .await
        .unwrap();
    assert!(!again, "the result already entered stays");
    assert_eq!(get_match(&db, m).await.winner, Some(a));
}

#[tokio::test]
async fn every_player_gets_a_pin_of_their_own() {
    use sea_orm::EntityTrait;
    let db = db().await;
    let (a, b) = (add_player(&db, "A").await, add_player(&db, "B").await);
    let pins: Vec<String> = entity::player::Entity::find()
        .all(&db)
        .await
        .unwrap()
        .into_iter()
        .filter(|p| [a, b].contains(&p.id))
        .map(|p| p.pin.unwrap())
        .collect();
    assert!(
        pins.iter()
            .all(|pin| pin.len() == 6 && pin.parse::<u32>().is_ok())
    );
    assert_ne!(pins[0], pins[1]);
}
