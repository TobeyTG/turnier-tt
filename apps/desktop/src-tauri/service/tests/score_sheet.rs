mod common;

use common::*;
use service::MatchService;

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
