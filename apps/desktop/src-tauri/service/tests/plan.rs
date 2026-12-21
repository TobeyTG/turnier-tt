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
