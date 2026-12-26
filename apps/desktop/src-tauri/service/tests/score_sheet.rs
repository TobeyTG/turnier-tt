mod common;

use common::*;
use service::{MatchService, ResultService};

#[tokio::test]
async fn matches_come_in_the_order_asked_for() {
    let db = db().await;
    let division = add_division(&db, Some(3)).await;
    let first = add_player(&db, "Erste").await;
    let second = add_player(&db, "Zweite").await;
    let a = add_match(&db, division, "group", (Some(first), Some(second)), None).await;
    let b = add_match(&db, division, "group", (Some(second), Some(first)), None).await;

    let ids = |matches: Vec<service::MatchDetails>| {
        matches.iter().map(|m| m.r#match.id).collect::<Vec<_>>()
    };
    let found = MatchService::get_matches_by_ids(&db, &[b, a])
        .await
        .unwrap();
    assert_eq!(ids(found), [b, a]);
    assert!(
        MatchService::get_matches_by_ids(&db, &[a, 999])
            .await
            .is_err()
    );
}

#[tokio::test]
async fn a_printed_sheet_counts_until_the_match_gets_another_player() {
    let db = db().await;
    let division = add_division(&db, Some(3)).await;
    let mut players = Vec::new();
    for name in ["A", "B", "C", "D"] {
        players.push(Some(add_player(&db, name).await));
    }
    let last = add_match(&db, division, "ko", (None, None), None).await;
    let semi = add_match(&db, division, "ko", (players[0], players[1]), Some(last)).await;
    let other = add_match(&db, division, "ko", (players[2], players[3]), Some(last)).await;
    for id in [semi, other] {
        ResultService::enter_result(&db, id, "1 2 3").await.unwrap();
    }
    MatchService::mark_sheets_printed(&db, &[last])
        .await
        .unwrap();

    ResultService::enter_result(&db, semi, "1 2 4")
        .await
        .unwrap();
    assert!(get_match(&db, last).await.sheet_printed);
    ResultService::enter_result(&db, semi, "-1 -2 -3")
        .await
        .unwrap();
    assert!(!get_match(&db, last).await.sheet_printed);
}

#[tokio::test]
async fn a_match_called_to_another_table_needs_a_new_sheet() {
    let db = db().await;
    let division = add_division(&db, Some(3)).await;
    let (a, b) = (add_player(&db, "A").await, add_player(&db, "B").await);
    let id = add_match(&db, division, "group", (Some(a), Some(b)), None).await;
    let printed_after_call = async |table: Option<&str>| {
        MatchService::assign_table(&db, id, table.map(Into::into))
            .await
            .unwrap();
        get_match(&db, id).await.sheet_printed
    };

    MatchService::mark_sheets_printed(&db, &[id]).await.unwrap();
    assert!(printed_after_call(Some("3")).await, "has no table on it");
    MatchService::mark_sheets_printed(&db, &[id]).await.unwrap();
    assert!(printed_after_call(None).await);
    assert!(printed_after_call(Some("3")).await, "same table again");
    assert!(!printed_after_call(Some("5")).await);
}
