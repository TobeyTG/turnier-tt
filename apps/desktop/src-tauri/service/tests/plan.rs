mod common;

use common::*;
use service::r#match::{MatchService, PlanSlot};

fn slot(match_id: i32, at: Option<&str>, table: Option<i32>) -> PlanSlot {
    PlanSlot {
        match_id,
        at: at.map(str::to_string),
        table,
    }
}

#[tokio::test]
async fn plans_a_match_into_a_cell_takes_the_cell_over_and_takes_it_out_again() {
    let db = db().await;
    let division = add_division(&db, None).await;
    let first = add_match(&db, division, "group", (None, None), None).await;
    let second = add_match(&db, division, "group", (None, None), None).await;

    MatchService::plan(&db, vec![slot(first, Some("2026-12-21T10:00"), Some(1))])
        .await
        .unwrap();
    let planned = get_match(&db, first).await;
    assert_eq!(
        (planned.planned_at.as_deref(), planned.planned_table),
        (Some("2026-12-21T10:00"), Some(1))
    );

    MatchService::plan(&db, vec![slot(second, Some("2026-12-21T10:00"), Some(1))])
        .await
        .unwrap();
    assert_eq!(
        get_match(&db, first).await.planned_at,
        None,
        "the cell is taken over"
    );
    assert_eq!(get_match(&db, second).await.planned_table, Some(1));

    MatchService::plan(&db, vec![slot(second, None, None)])
        .await
        .unwrap();
    assert_eq!(get_match(&db, second).await.planned_at, None);

    assert!(
        MatchService::plan(&db, vec![slot(first, Some("10:00"), Some(1))])
            .await
            .is_err()
    );
}

#[tokio::test]
async fn a_running_match_keeps_its_cell() {
    let db = db().await;
    let division = add_division(&db, None).await;
    let (a, b) = (add_player(&db, "A").await, add_player(&db, "B").await);
    let running = add_match(&db, division, "group", (Some(a), Some(b)), None).await;
    let other = add_match(&db, division, "group", (None, None), None).await;
    let cell = |id| slot(id, Some("2026-12-21T10:00"), Some(1));
    MatchService::plan(&db, vec![cell(running)]).await.unwrap();
    MatchService::assign_table(&db, running, Some("3".into()))
        .await
        .unwrap();
    assert!(MatchService::plan(&db, vec![cell(other)]).await.is_err());
    assert!(
        MatchService::plan(&db, vec![slot(running, None, None)])
            .await
            .is_err()
    );
    assert_eq!(get_match(&db, running).await.planned_table, Some(1));
}

#[tokio::test]
async fn a_row_stays_when_its_last_match_leaves_until_it_is_removed() {
    let db = db().await;
    let division = add_division(&db, None).await;
    let id = add_match(&db, division, "group", (None, None), None).await;
    let (ten, eleven) = ("2026-12-21T10:00", "2026-12-21T11:00");
    MatchService::add_plan_row(&db, eleven.into())
        .await
        .unwrap();
    MatchService::add_plan_row(&db, eleven.into())
        .await
        .unwrap();
    assert!(
        MatchService::add_plan_row(&db, "11:00".into())
            .await
            .is_err()
    );

    MatchService::plan(&db, vec![slot(id, Some(ten), Some(1))])
        .await
        .unwrap();
    MatchService::plan(&db, vec![slot(id, None, None)])
        .await
        .unwrap();
    assert_eq!(MatchService::plan_rows(&db).await.unwrap(), [ten, eleven]);

    // Clearing takes only the rows it is told to, and leaves running matches where they are.
    let (a, b) = (add_player(&db, "A").await, add_player(&db, "B").await);
    let running = add_match(&db, division, "group", (Some(a), Some(b)), None).await;
    MatchService::plan(
        &db,
        vec![
            slot(id, Some(ten), Some(1)),
            slot(running, Some(ten), Some(2)),
        ],
    )
    .await
    .unwrap();
    MatchService::assign_table(&db, running, Some("2".into()))
        .await
        .unwrap();
    MatchService::clear_plan(&db, vec![id, running], vec![ten.into()])
        .await
        .unwrap();
    assert_eq!(MatchService::plan_rows(&db).await.unwrap(), [eleven]);
    assert_eq!(get_match(&db, id).await.planned_at, None);
    assert_eq!(get_match(&db, running).await.planned_table, Some(2));
}
