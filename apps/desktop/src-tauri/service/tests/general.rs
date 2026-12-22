mod common;

use ::entity::{division, player, tournament};
use common::*;
use rand::SeedableRng;
use rand::rngs::StdRng;
use sea_orm::*;
use service::{DivisionService, GeneralService, GroupStageService, ResultService};

#[tokio::test]
async fn the_next_edition_keeps_the_classes_and_nothing_else() {
    let db = db().await;
    tournament::ActiveModel {
        id: Set(1),
        name: Set("Stadtmeisterschaft".into()),
        place: Set(String::new()),
        table_number: Set(12),
        sync_data: Set(false),
        print_on_shout: Set(false),
        printer: Set(String::new()),
        sync_token: Set(String::new()),
        live_url: Set(String::new()),
        self_scoring: Set(false),
        clicktt_file: Set(None),
        uuid: Set(Some(uuid::Uuid::new_v4())),
        ..Default::default()
    }
    .insert(&db)
    .await
    .unwrap();
    let before = tournament::Entity::find()
        .one(&db)
        .await
        .unwrap()
        .unwrap()
        .uuid;
    let d = add_division(&db, None).await;
    for i in 0..4 {
        let p = add_player_with_club(&db, &format!("P{i}"), &format!("C{i}"), 1000 + i * 10).await;
        enroll(&db, p, d).await;
    }
    GroupStageService::setup(&db, d, 1, 2).await.unwrap();
    GroupStageService::draw(&db, d, &mut StdRng::seed_from_u64(1))
        .await
        .unwrap();
    for m in ::entity::r#match::Entity::find().all(&db).await.unwrap() {
        ResultService::enter_result(&db, m.id, "1 1 1")
            .await
            .unwrap();
    }
    DivisionService::create_follow_up(&db, d, false)
        .await
        .unwrap();

    GeneralService::start_next(&db).await.unwrap();

    let divisions = division::Entity::find().all(&db).await.unwrap();
    assert_eq!(divisions.len(), 1);
    assert!(!divisions[0].certificates_printed);
    assert_eq!(player::Entity::find().count(&db).await.unwrap(), 0);
    assert_eq!(
        ::entity::r#match::Entity::find().count(&db).await.unwrap(),
        0
    );
    let after = tournament::Entity::find().one(&db).await.unwrap().unwrap();
    assert_eq!(
        (after.name.as_str(), after.table_number),
        ("Stadtmeisterschaft", 12)
    );
    assert_ne!(after.uuid, before);
}
