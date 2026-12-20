use ::entity::{division, r#match, player, set};
use migration::{Migrator, MigratorTrait};
use sea_orm::*;
use service::{ResultError, ResultService};

async fn db() -> DatabaseConnection {
    let db = Database::connect("sqlite::memory:").await.unwrap();
    Migrator::up(&db, None).await.unwrap();
    db
}

async fn add_division(db: &DatabaseConnection, win_sets: Option<i32>) -> i32 {
    division::ActiveModel {
        name: Set("Herren".into()),
        win_sets: Set(win_sets),
        phase: Set(Some("group".into())),
        ..Default::default()
    }
    .insert(db)
    .await
    .unwrap()
    .id
}

async fn add_player(db: &DatabaseConnection, name: &str) -> i32 {
    player::ActiveModel {
        first_name: Set(name.into()),
        last_name: Set(name.into()),
        birth_year: Set(2000),
        ttr: Set(1500),
        gender: Set("men".into()),
        ..Default::default()
    }
    .insert(db)
    .await
    .unwrap()
    .id
}

async fn add_match(
    db: &DatabaseConnection,
    division_id: i32,
    match_type: &str,
    players: (Option<i32>, Option<i32>),
    parent: Option<i32>,
) -> i32 {
    r#match::ActiveModel {
        division_id: Set(Some(division_id)),
        match_type: Set(match_type.into()),
        player1: Set(players.0),
        player2: Set(players.1),
        parent_match_id: Set(parent),
        done: Set(false),
        ..Default::default()
    }
    .insert(db)
    .await
    .unwrap()
    .id
}

async fn get_match(db: &DatabaseConnection, id: i32) -> r#match::Model {
    r#match::Entity::find_by_id(id)
        .one(db)
        .await
        .unwrap()
        .unwrap()
}

async fn sets_of(db: &DatabaseConnection, match_id: i32) -> Vec<(i32, i32)> {
    set::Entity::find()
        .filter(set::Column::MatchId.eq(match_id))
        .order_by_asc(set::Column::SetNumber)
        .all(db)
        .await
        .unwrap()
        .into_iter()
        .map(|s| (s.player1_score, s.player2_score))
        .collect()
}

async fn phase(db: &DatabaseConnection, division_id: i32) -> Option<String> {
    division::Entity::find_by_id(division_id)
        .one(db)
        .await
        .unwrap()
        .unwrap()
        .phase
}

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
