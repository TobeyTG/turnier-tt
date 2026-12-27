mod common;

use ::entity::{division, player, tournament};
use common::*;
use rand::SeedableRng;
use rand::rngs::StdRng;
use sea_orm::*;
use service::{
    DivisionService, GeneralService, GroupStageService, MatchService, ResultService,
    TournamentService,
};

#[tokio::test]
async fn the_next_edition_keeps_the_classes_and_nothing_else() {
    let db = db().await;
    tournament::ActiveModel {
        id: Set(1),
        name: Set("Stadtmeisterschaft".into()),
        place: Set(String::new()),
        table_number: Set(12),
        sync_data: Set(true),
        print_on_shout: Set(false),
        printer: Set(String::new()),
        sync_token: Set(String::new()),
        live_url: Set(String::new()),
        self_scoring: Set(true),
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
    assert!(!after.sync_data && !after.self_scoring);
}

#[tokio::test]
async fn a_running_match_keeps_its_table_and_its_clock() {
    let db = db().await;
    let tournament = |table_number| tournament::Model {
        id: 1,
        uuid: None,
        name: String::new(),
        place: String::new(),
        table_number,
        sync_data: false,
        print_on_shout: false,
        printer: String::new(),
        sync_token: String::new(),
        live_url: String::new(),
        self_scoring: false,
        clicktt_file: None,
        live_secret: String::new(),
    };
    let set_tables = |n| TournamentService::create_or_update_tournament(&db, tournament(n));
    set_tables(9).await.unwrap();
    let d = add_division(&db, None).await;
    let (a, b) = (add_player(&db, "A").await, add_player(&db, "B").await);
    let id = add_match(&db, d, "group", (Some(a), Some(b)), None).await;
    MatchService::assign_table(&db, id, Some("9".into()))
        .await
        .unwrap();
    let called = get_match(&db, id).await.match_date;
    assert!(called.is_some());

    let refused = set_tables(8).await.unwrap_err().to_string();
    assert!(refused.contains("An Tisch 9 läuft noch ein Spiel"));

    tokio::time::sleep(std::time::Duration::from_millis(5)).await;
    MatchService::assign_table(&db, id, Some("2".into()))
        .await
        .unwrap();
    assert_eq!(get_match(&db, id).await.match_date, called);
    set_tables(8).await.unwrap();
}

#[tokio::test]
async fn a_restored_backup_of_the_same_tournament_leaves_live_as_it_is() {
    let db = db().await;
    let get = async || {
        TournamentService::get_tournament(&db)
            .await
            .unwrap()
            .unwrap()
    };
    tournament::Entity::insert(tournament::ActiveModel {
        uuid: Set(Some(uuid::Uuid::new_v4())),
        name: Set("Sicherung".into()),
        place: Set(String::new()),
        print_on_shout: Set(false),
        sync_data: Set(false),
        printer: Set(String::new()),
        table_number: Set(8),
        sync_token: Set(String::new()),
        ..Default::default()
    })
    .exec(&db)
    .await
    .unwrap();
    let live = tournament::Model {
        name: "Jetzt".into(),
        sync_data: true,
        live_url: "https://live.example".into(),
        ..get().await
    };
    let other = tournament::Model {
        uuid: Some(uuid::Uuid::new_v4()),
        ..live.clone()
    };
    TournamentService::keep_live(&db, &other).await.unwrap();
    assert!(!get().await.sync_data);
    TournamentService::keep_live(&db, &live).await.unwrap();
    let kept = get().await;
    assert!(kept.sync_data && kept.live_url == live.live_url && kept.name == "Sicherung");
}
