mod common;

use ::entity::{division, group, group_player, r#match};
use common::*;
use rand::SeedableRng;
use rand::rngs::StdRng;
use sea_orm::*;
use service::{GroupStageService, ResultService};

async fn group_matches(db: &DatabaseConnection, group_id: i32) -> Vec<r#match::Model> {
    r#match::Entity::find()
        .filter(r#match::Column::GroupId.eq(group_id))
        .all(db)
        .await
        .unwrap()
}

async fn members(db: &DatabaseConnection, group_id: i32) -> Vec<i32> {
    let mut ids: Vec<i32> = group_player::Entity::find()
        .filter(group_player::Column::GroupId.eq(group_id))
        .all(db)
        .await
        .unwrap()
        .into_iter()
        .map(|gp| gp.player_id)
        .collect();
    ids.sort();
    ids
}

#[tokio::test]
async fn setup_replaces_groups_and_starts_the_group_phase() {
    let db = db().await;
    let division = add_division(&db, None).await;
    GroupStageService::setup(&db, division, 3, 1).await.unwrap();
    let groups = GroupStageService::setup(&db, division, 2, 2).await.unwrap();

    assert_eq!(
        groups.iter().map(|g| g.name.as_str()).collect::<Vec<_>>(),
        vec!["A", "B"]
    );
    assert_eq!(group::Entity::find().count(&db).await.unwrap(), 2);
    let d = division::Entity::find_by_id(division)
        .one(&db)
        .await
        .unwrap()
        .unwrap();
    assert_eq!(
        (d.qualifying_places, d.phase.as_deref()),
        (Some(2), Some("group"))
    );
}

#[tokio::test]
async fn draw_fills_groups_separates_clubs_and_creates_round_robins() {
    let db = db().await;
    let division = add_division(&db, None).await;
    for (i, club) in ["TTC", "TTC", "SV", "SV", "TSG", "TSG", "FC", "FC"]
        .iter()
        .enumerate()
    {
        let id = add_player_with_club(&db, &format!("P{i}"), club, 1500 + i as i32).await;
        enroll(&db, id, division).await;
    }
    let groups = GroupStageService::setup(&db, division, 2, 2).await.unwrap();
    GroupStageService::draw(&db, division, &mut StdRng::seed_from_u64(3))
        .await
        .unwrap();

    for g in &groups {
        let players = members(&db, g.id).await;
        assert_eq!(players.len(), 4);
        assert_eq!(group_matches(&db, g.id).await.len(), 6);
    }
    let a = members(&db, groups[0].id).await;
    for pair in [[1, 2], [3, 4], [5, 6], [7, 8]] {
        assert_eq!(
            a.iter().filter(|id| pair.contains(id)).count(),
            1,
            "club split in {a:?}"
        );
    }

    GroupStageService::draw(&db, division, &mut StdRng::seed_from_u64(4))
        .await
        .unwrap();
    assert_eq!(r#match::Entity::find().count(&db).await.unwrap(), 12);
}

#[tokio::test]
async fn adding_a_player_keeps_results_and_adds_only_missing_matches() {
    let db = db().await;
    let division = add_division(&db, None).await;
    let groups = GroupStageService::setup(&db, division, 1, 2).await.unwrap();
    let g = groups[0].id;
    let (a, b, c) = (
        add_player(&db, "A").await,
        add_player(&db, "B").await,
        add_player(&db, "C").await,
    );
    GroupStageService::add_player(&db, g, a).await.unwrap();
    GroupStageService::add_player(&db, g, b).await.unwrap();
    let first = group_matches(&db, g).await;
    assert_eq!(first.len(), 1);
    ResultService::enter_result(&db, first[0].id, "1 2 3")
        .await
        .unwrap();

    GroupStageService::add_player(&db, g, c).await.unwrap();
    let matches = group_matches(&db, g).await;
    assert_eq!(matches.len(), 3);
    assert!(matches.iter().any(|m| m.id == first[0].id && m.done));

    GroupStageService::add_player(&db, g, c).await.unwrap();
    assert_eq!(group_matches(&db, g).await.len(), 3);
}

#[tokio::test]
async fn moving_and_removing_a_player_takes_their_matches_along() {
    let db = db().await;
    let division = add_division(&db, None).await;
    let groups = GroupStageService::setup(&db, division, 2, 2).await.unwrap();
    let (a, b, c) = (
        add_player(&db, "A").await,
        add_player(&db, "B").await,
        add_player(&db, "C").await,
    );
    for p in [a, b, c] {
        GroupStageService::add_player(&db, groups[0].id, p)
            .await
            .unwrap();
    }
    assert_eq!(group_matches(&db, groups[0].id).await.len(), 3);

    GroupStageService::add_player(&db, groups[1].id, c)
        .await
        .unwrap();
    assert_eq!(members(&db, groups[0].id).await, vec![a, b]);
    assert_eq!(group_matches(&db, groups[0].id).await.len(), 1);

    GroupStageService::remove_player(&db, groups[0].id, b)
        .await
        .unwrap();
    assert_eq!(members(&db, groups[0].id).await, vec![a]);
    assert!(group_matches(&db, groups[0].id).await.is_empty());
}

#[tokio::test]
async fn clear_and_delete_remove_players_and_matches() {
    let db = db().await;
    let division = add_division(&db, None).await;
    let groups = GroupStageService::setup(&db, division, 1, 1).await.unwrap();
    for name in ["A", "B"] {
        let p = add_player(&db, name).await;
        GroupStageService::add_player(&db, groups[0].id, p)
            .await
            .unwrap();
    }
    GroupStageService::clear(&db, division).await.unwrap();
    assert!(members(&db, groups[0].id).await.is_empty());
    assert_eq!(r#match::Entity::find().count(&db).await.unwrap(), 0);

    GroupStageService::delete(&db, division).await.unwrap();
    assert_eq!(group::Entity::find().count(&db).await.unwrap(), 0);
}

#[tokio::test]
async fn players_without_group_excludes_grouped_players_of_this_division_only() {
    let db = db().await;
    let division = add_division(&db, None).await;
    let other = add_division(&db, None).await;
    let groups = GroupStageService::setup(&db, division, 1, 1).await.unwrap();
    let other_groups = GroupStageService::setup(&db, other, 1, 1).await.unwrap();
    let (a, b) = (add_player(&db, "A").await, add_player(&db, "B").await);
    for p in [a, b] {
        enroll(&db, p, division).await;
        enroll(&db, p, other).await;
    }
    GroupStageService::add_player(&db, groups[0].id, a)
        .await
        .unwrap();
    GroupStageService::add_player(&db, other_groups[0].id, b)
        .await
        .unwrap();

    let free: Vec<i32> = GroupStageService::players_without_group(&db, division)
        .await
        .unwrap()
        .into_iter()
        .map(|p| p.player.id)
        .collect();
    assert_eq!(free, vec![b]);
}
