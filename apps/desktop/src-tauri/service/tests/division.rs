mod common;

use ::entity::{division, r#match, player_division};
use common::*;
use rand::SeedableRng;
use rand::rngs::StdRng;
use sea_orm::*;
use service::{DivisionService, GroupStageService, ResultService};

#[tokio::test]
async fn endrunde_and_trostrunde_take_the_group_places() {
    let db = db().await;
    let division = add_division(&db, None).await;
    for i in 0..6 {
        let p = add_player_with_club(&db, &format!("P{i}"), &format!("C{i}"), 1000 + i * 10).await;
        enroll(&db, p, division).await;
    }
    GroupStageService::setup(&db, division, 2, 2).await.unwrap();
    GroupStageService::draw(&db, division, &mut StdRng::seed_from_u64(3))
        .await
        .unwrap();
    assert!(
        DivisionService::create_follow_up(&db, division, false)
            .await
            .is_err()
    );

    for m in r#match::Entity::find()
        .filter(r#match::Column::DivisionId.eq(division))
        .all(&db)
        .await
        .unwrap()
    {
        ResultService::enter_result(&db, m.id, "1 2 3")
            .await
            .unwrap();
    }

    let endrunde = DivisionService::create_follow_up(&db, division, false)
        .await
        .unwrap();
    let trostrunde = DivisionService::create_follow_up(&db, division, true)
        .await
        .unwrap();
    let entries = |id: i32| {
        player_division::Entity::find()
            .filter(player_division::Column::DivisionId.eq(id))
            .order_by_asc(player_division::Column::SetPosition)
            .all(&db)
    };
    let finals = entries(endrunde).await.unwrap();
    assert_eq!(finals.len(), 4);
    assert_eq!(
        finals.iter().map(|e| e.set_position).collect::<Vec<_>>(),
        vec![Some(1), Some(2), Some(3), Some(4)]
    );
    assert!(finals.iter().all(|e| e.is_present == Some(true)));
    assert_eq!(entries(trostrunde).await.unwrap().len(), 2);
    let name = division::Entity::find_by_id(endrunde)
        .one(&db)
        .await
        .unwrap()
        .unwrap()
        .name;
    assert!(name.ends_with("– Endrunde"), "{name}");

    // The two of each Vorrunde group met already: that match is taken over, not played again.
    GroupStageService::setup(&db, endrunde, 1, 2).await.unwrap();
    GroupStageService::draw(&db, endrunde, &mut StdRng::seed_from_u64(1))
        .await
        .unwrap();
    let matches = r#match::Entity::find()
        .filter(r#match::Column::DivisionId.eq(endrunde))
        .all(&db)
        .await
        .unwrap();
    assert_eq!(matches.len(), 6);
    let carried: Vec<_> = matches
        .iter()
        .filter(|m| m.carried_from.is_some())
        .collect();
    assert_eq!(carried.len(), 2);
    for m in &carried {
        assert!(m.done && m.winner.is_some());
        assert_eq!(sets_of(&db, m.id).await.len(), 3);
    }

    // A correction in the Vorrunde reaches the Endrunde's copy.
    let copy = carried[0];
    ResultService::enter_result(&db, copy.carried_from.unwrap(), "-1 -2 4 -5")
        .await
        .unwrap();
    let copy = r#match::Entity::find_by_id(copy.id)
        .one(&db)
        .await
        .unwrap()
        .unwrap();
    assert_eq!(copy.winner, copy.player2);
    assert_eq!(sets_of(&db, copy.id).await.len(), 4);
}

#[tokio::test]
async fn switching_to_the_cup_takes_every_match_back() {
    let db = db().await;
    let division = add_division(&db, None).await;
    for i in 0..4 {
        let p = add_player(&db, &format!("P{i}")).await;
        enroll(&db, p, division).await;
    }
    GroupStageService::setup(&db, division, 1, 2).await.unwrap();
    GroupStageService::draw(&db, division, &mut StdRng::seed_from_u64(1))
        .await
        .unwrap();
    let mut form = division::Entity::find_by_id(division)
        .one(&db)
        .await
        .unwrap()
        .unwrap();
    form.name = "Umbenannt".into();
    DivisionService::update_by_id(&db, division, form.clone())
        .await
        .unwrap();
    let matches = || {
        r#match::Entity::find()
            .filter(r#match::Column::DivisionId.eq(division))
            .count(&db)
    };
    assert_eq!(
        matches().await.unwrap(),
        6,
        "a plain edit keeps the matches"
    );

    form.system = "groups".into();
    DivisionService::update_by_id(&db, division, form.clone())
        .await
        .unwrap();
    assert_eq!(
        matches().await.unwrap(),
        6,
        "groups only keeps the group matches"
    );

    form.system = "cup".into();
    DivisionService::update_by_id(&db, division, form)
        .await
        .unwrap();
    assert_eq!(matches().await.unwrap(), 0);
    assert_eq!(
        ::entity::group::Entity::find()
            .filter(::entity::group::Column::DivisionId.eq(division))
            .count(&db)
            .await
            .unwrap(),
        0
    );
}
