mod common;

use common::*;
use migration::{Migrator, MigratorTrait};
use sea_orm::Database;
use service::{HallService, MatchService, TablePosition};

fn at(number: i32, column: i32, row: i32) -> TablePosition {
    TablePosition {
        number,
        column,
        row,
    }
}

async fn stored(db: &sea_orm::DatabaseConnection) -> Vec<(i32, bool, Option<i32>, Option<i32>)> {
    let tables = HallService::tables(db).await.unwrap();
    tables
        .into_iter()
        .map(|t| (t.number, t.locked, t.grid_column, t.grid_row))
        .collect()
}

#[tokio::test]
async fn a_locked_table_takes_no_match_until_it_is_unlocked() {
    let db = db().await;
    let division = add_division(&db, None).await;
    let (a, b) = (add_player(&db, "A").await, add_player(&db, "B").await);
    let game = add_match(&db, division, "group", (Some(a), Some(b)), None).await;

    HallService::set_locked(&db, 3, true).await.unwrap();
    let refused = MatchService::assign_table(&db, game, Some("3".into()))
        .await
        .unwrap_err();
    assert!(refused.to_string().contains("gesperrt"));
    MatchService::assign_table(&db, game, Some("4".into()))
        .await
        .unwrap();

    HallService::set_locked(&db, 3, false).await.unwrap();
    MatchService::assign_table(&db, game, Some("3".into()))
        .await
        .unwrap();
}

#[tokio::test]
async fn locks_and_layout_do_not_touch_each_other() {
    let db = db().await;
    HallService::set_locked(&db, 2, true).await.unwrap();
    HallService::arrange(&db, vec![at(1, 0, 0), at(2, 4, 1)])
        .await
        .unwrap();
    HallService::set_locked(&db, 1, true).await.unwrap();
    assert_eq!(
        stored(&db).await,
        [(1, true, Some(0), Some(0)), (2, true, Some(4), Some(1))]
    );

    HallService::arrange(&db, vec![]).await.unwrap();
    assert_eq!(
        stored(&db).await,
        [(1, true, None, None), (2, true, None, None)]
    );
}

#[tokio::test]
async fn a_layout_that_does_not_fit_changes_nothing() {
    let db = db().await;
    HallService::arrange(&db, vec![at(1, 0, 0)]).await.unwrap();
    for wrong in [vec![at(1, 2, 2), at(2, 2, 2)], vec![at(1, -1, 0)]] {
        assert!(HallService::arrange(&db, wrong).await.is_err());
    }
    assert_eq!(stored(&db).await, [(1, false, Some(0), Some(0))]);
}

#[tokio::test]
async fn two_computers_arrange_without_undoing_each_other() {
    let db = db().await;
    // Both still see the order of the numbers.
    let shown = vec![at(1, 0, 0), at(2, 1, 0), at(3, 2, 0)];
    HallService::move_table(&db, at(1, 5, 5), shown.clone())
        .await
        .unwrap();
    HallService::move_table(&db, at(3, 1, 0), shown)
        .await
        .unwrap();
    assert_eq!(
        stored(&db).await,
        [
            (1, false, Some(5), Some(5)),
            (2, false, Some(2), Some(0)),
            (3, false, Some(1), Some(0))
        ]
    );
    assert!(
        HallService::move_table(&db, at(1, 20, 0), vec![])
            .await
            .is_err()
    );
}

#[tokio::test]
async fn two_moves_at_the_same_time_both_count() {
    let path = std::path::Path::new(env!("CARGO_TARGET_TMPDIR")).join("moves.db");
    let _ = std::fs::remove_file(&path);
    let db = Database::connect(format!("sqlite:{}?mode=rwc", path.display()))
        .await
        .unwrap();
    Migrator::up(&db, None).await.unwrap();
    for round in 0..20 {
        let (a, b) = tokio::join!(
            HallService::move_table(&db, at(1, round % 10, 1), vec![]),
            HallService::move_table(&db, at(2, round % 10, 2), vec![]),
        );
        a.unwrap();
        b.unwrap();
        assert_eq!(
            stored(&db).await,
            [
                (1, false, Some(round % 10), Some(1)),
                (2, false, Some(round % 10), Some(2))
            ]
        );
    }
    db.close().await.unwrap();
}
