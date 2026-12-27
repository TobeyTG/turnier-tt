mod common;

use ::entity::{division, player, player_division};
use common::*;
use sea_orm::*;
use service::{PlayerImport, PlayerService};

fn data(name: &str) -> player::Model {
    player::Model {
        id: 0,
        first_name: name.into(),
        last_name: name.into(),
        club: None,
        birth_year: 2000,
        ttr: 1500,
        gender: "men".into(),
        start_number: None,
        paid: false,
        pin: None,
        clicktt: false,
        team: false,
        late: false,
        paid_amount: None,
        paid_at: None,
        pronunciation: None,
    }
}

async fn entries(db: &DatabaseConnection, player_id: i32) -> Vec<player_division::Model> {
    player_division::Entity::find()
        .filter(player_division::Column::PlayerId.eq(player_id))
        .order_by_asc(player_division::Column::DivisionId)
        .all(db)
        .await
        .unwrap()
}

#[tokio::test]
async fn updating_a_player_keeps_the_seeding_of_divisions_they_stay_in() {
    let db = db().await;
    let (a, b, c) = (
        add_division(&db, None).await,
        add_division(&db, None).await,
        add_division(&db, None).await,
    );
    let p = PlayerService::save(&db, None, data("Anna"), vec![a, b])
        .await
        .unwrap();
    let mut entry: player_division::ActiveModel = entries(&db, p.id).await[0].clone().into();
    entry.set_position = Set(Some(1));
    entry.update(&db).await.unwrap();

    let updated = PlayerService::save(
        &db,
        Some(p.id),
        player::Model {
            ttr: 1700,
            ..data("Anna")
        },
        vec![a, c],
    )
    .await
    .unwrap();
    assert_eq!(updated.ttr, 1700);
    let after = entries(&db, p.id).await;
    assert_eq!(
        after.iter().map(|e| e.division_id).collect::<Vec<_>>(),
        vec![a, c]
    );
    assert_eq!(after[0].set_position, Some(1));
}

#[tokio::test]
async fn import_is_all_or_nothing() {
    let db = db().await;
    add_division(&db, None).await;
    let row = |name: &str, division: &str| PlayerImport {
        player: data(name),
        division: division.into(),
    };

    let err = PlayerService::import(&db, vec![row("A", "Herren"), row("B", "Damen")])
        .await
        .unwrap_err();
    assert!(err.to_string().contains("Zeile 2"));
    assert_eq!(player::Entity::find().count(&db).await.unwrap(), 0);

    assert_eq!(
        PlayerService::import(&db, vec![row("A", "Herren "), row("B", "Herren")])
            .await
            .unwrap(),
        2
    );
    assert_eq!(player_division::Entity::find().count(&db).await.unwrap(), 2);
}

#[tokio::test]
async fn participants_come_with_attendance_and_seeding_order() {
    let db = db().await;
    let division = add_division(&db, None).await;
    let low = PlayerService::save(
        &db,
        None,
        player::Model {
            ttr: 1200,
            ..data("Low")
        },
        vec![division],
    )
    .await
    .unwrap();
    let high = PlayerService::save(
        &db,
        None,
        player::Model {
            ttr: 1800,
            ..data("High")
        },
        vec![division],
    )
    .await
    .unwrap();
    let seeded = PlayerService::save(
        &db,
        None,
        player::Model {
            ttr: 1000,
            ..data("Seeded")
        },
        vec![division],
    )
    .await
    .unwrap();
    service::PlayerDivisionService::update_entry(&db, seeded.id, division, true, Some(1))
        .await
        .unwrap();

    let participants = service::PlayerDivisionService::participants(&db, division)
        .await
        .unwrap();
    let order: Vec<i32> = participants.iter().map(|p| p.player.id).collect();
    assert_eq!(order, vec![seeded.id, high.id, low.id]);
    assert!(participants[0].is_present && !participants[1].is_present);
}

#[tokio::test]
async fn start_numbers_go_by_name_and_continue_after_the_highest() {
    let db = db().await;
    let save = |name: &'static str| PlayerService::save(&db, None, data(name), vec![]);
    let (b, a) = (save("B").await.unwrap(), save("A").await.unwrap());
    assert_eq!(PlayerService::assign_start_numbers(&db).await.unwrap(), 2);
    let number = |id: i32| {
        let db = &db;
        async move {
            player::Entity::find_by_id(id)
                .one(db)
                .await
                .unwrap()
                .unwrap()
                .start_number
        }
    };
    assert_eq!((number(a.id).await, number(b.id).await), (Some(1), Some(2)));

    let late = save("0 Late").await.unwrap();
    assert_eq!(PlayerService::assign_start_numbers(&db).await.unwrap(), 1);
    assert_eq!(number(late.id).await, Some(3), "numbers already given stay");
    PlayerService::save(&db, Some(a.id), data("A2"), vec![])
        .await
        .unwrap();
    assert_eq!(number(a.id).await, Some(1), "editing keeps the number");

    PlayerService::clear_start_numbers(&db).await.unwrap();
    assert_eq!((number(a.id).await, number(late.id).await), (None, None));
}

#[tokio::test]
async fn new_registrations_respect_the_limits_of_the_class() {
    let db = db().await;
    let division = add_division(&db, None).await;
    let mut limits: ::entity::division::ActiveModel =
        ::entity::division::Entity::find_by_id(division)
            .one(&db)
            .await
            .unwrap()
            .unwrap()
            .into();
    limits.ttr_until = Set(Some(1400));
    limits.birth_year_from = Set(Some(1990));
    limits.gender = Set(Some("woman".into()));
    limits.update(&db).await.unwrap();

    let err = PlayerService::save(&db, None, data("Strong"), vec![division])
        .await
        .unwrap_err();
    assert!(err.to_string().contains("nur für Damen"), "{err}");

    let woman = |ttr: i32, birth_year: i32| player::Model {
        gender: "woman".into(),
        ttr,
        birth_year,
        ..data("W")
    };
    let err = PlayerService::save(&db, None, woman(1500, 2000), vec![division])
        .await
        .unwrap_err();
    assert!(
        err.to_string().contains("TTR 1500 (höchstens 1400)"),
        "{err}"
    );
    let err = PlayerService::save(&db, None, woman(1300, 1980), vec![division])
        .await
        .unwrap_err();
    assert!(
        err.to_string().contains("Jahrgang 1980 (erlaubt ab 1990)"),
        "{err}"
    );

    let ok = PlayerService::save(&db, None, woman(1300, 2000), vec![division])
        .await
        .unwrap();
    // Gaining TTR later does not throw anyone out.
    PlayerService::save(&db, Some(ok.id), woman(1600, 2000), vec![division])
        .await
        .unwrap();
    assert_eq!(entries(&db, ok.id).await.len(), 1);
}

#[tokio::test]
async fn paying_marks_the_player_present_everywhere() {
    let db = db().await;
    let division = add_division(&db, None).await;
    let player = add_player(&db, "Zahler").await;
    enroll(&db, player, division).await;
    PlayerService::set_paid(&db, vec![player], true)
        .await
        .unwrap();
    let entry = player_division::Entity::find()
        .filter(player_division::Column::PlayerId.eq(player))
        .one(&db)
        .await
        .unwrap()
        .unwrap();
    assert_eq!(entry.is_present, Some(true));
    let paid = |p: player::Model| p.paid;
    assert!(paid(
        player::Entity::find_by_id(player)
            .one(&db)
            .await
            .unwrap()
            .unwrap()
    ));
}

#[tokio::test]
async fn leaving_a_class_takes_the_player_out_of_its_groups() {
    let db = db().await;
    let division = add_division(&db, None).await;
    let mut ids = Vec::new();
    for i in 0..4 {
        let p = add_player(&db, &format!("P{i}")).await;
        enroll(&db, p, division).await;
        ids.push(p);
    }
    service::GroupStageService::setup(&db, division, 1, 2)
        .await
        .unwrap();
    service::GroupStageService::draw(
        &db,
        division,
        &mut <rand::rngs::StdRng as rand::SeedableRng>::seed_from_u64(1),
    )
    .await
    .unwrap();
    PlayerService::save(&db, Some(ids[0]), data("P0"), vec![])
        .await
        .unwrap();

    let left = ::entity::r#match::Entity::find()
        .filter(
            Condition::any()
                .add(::entity::r#match::Column::Player1.eq(ids[0]))
                .add(::entity::r#match::Column::Player2.eq(ids[0])),
        )
        .count(&db)
        .await
        .unwrap();
    assert_eq!(left, 0);
    assert_eq!(
        ::entity::group_player::Entity::find()
            .filter(::entity::group_player::Column::PlayerId.eq(ids[0]))
            .count(&db)
            .await
            .unwrap(),
        0
    );
}

#[tokio::test]
async fn a_player_in_the_ko_cannot_be_deleted_or_unregistered() {
    let db = db().await;
    let division = add_division(&db, None).await;
    let mut ids = Vec::new();
    for i in 0..2 {
        let p = add_player(&db, &format!("P{i}")).await;
        enroll(&db, p, division).await;
        ids.push(p);
    }
    service::KoService::draw(
        &db,
        division,
        service::KoDrawMode::Seeded,
        &mut <rand::rngs::StdRng as rand::SeedableRng>::seed_from_u64(1),
    )
    .await
    .unwrap();
    assert!(
        PlayerService::delete_player_by_id(&db, ids[0])
            .await
            .is_err()
    );
    assert!(
        PlayerService::save(&db, Some(ids[0]), data("P0"), vec![])
            .await
            .is_err()
    );
    assert_eq!(entries(&db, ids[0]).await.len(), 1);
}

#[tokio::test]
async fn several_players_join_a_class_at_once_and_misfits_say_why() {
    let db = db().await;
    let division = add_division(&db, None).await;
    let mut limits: ::entity::division::ActiveModel =
        ::entity::division::Entity::find_by_id(division)
            .one(&db)
            .await
            .unwrap()
            .unwrap()
            .into();
    limits.ttr_until = Set(Some(1600));
    limits.update(&db).await.unwrap();

    let entered = PlayerService::save(&db, None, data("Anna"), vec![division])
        .await
        .unwrap();
    let ben = PlayerService::save(&db, None, data("Ben"), vec![])
        .await
        .unwrap();
    let cleo = PlayerService::save(&db, None, data("Cleo"), vec![])
        .await
        .unwrap();
    let strong = player::Model {
        ttr: 1900,
        ..data("Dora")
    };
    let dora = PlayerService::save(&db, None, strong, vec![])
        .await
        .unwrap();

    let candidates = PlayerService::candidates(&db, division).await.unwrap();
    let names: Vec<_> = candidates
        .iter()
        .map(|c| c.player.first_name.as_str())
        .collect();
    assert_eq!(names, ["Ben", "Cleo", "Dora"], "Anna is in already");
    assert_eq!(candidates[0].reason, None);
    assert_eq!(
        candidates[2].reason.as_deref(),
        Some("TTR 1900 (höchstens 1600)")
    );

    // One misfit fails the whole batch.
    let err = PlayerService::enroll_all(&db, division, vec![ben.id, dora.id])
        .await
        .unwrap_err();
    assert!(err.to_string().contains("passt nicht"), "{err}");
    assert!(entries(&db, ben.id).await.is_empty());

    let added = PlayerService::enroll_all(&db, division, vec![ben.id, cleo.id])
        .await
        .unwrap();
    assert_eq!(added, 2);
    assert_eq!(entries(&db, cleo.id).await.len(), 1);
    assert_eq!(entries(&db, entered.id).await.len(), 1);
}

#[tokio::test]
async fn an_endrunde_costs_nothing_extra() {
    let db = db().await;
    let vorrunde = add_division(&db, None).await;
    let endrunde = add_division(&db, None).await;
    for (id, from) in [(vorrunde, None), (endrunde, Some(vorrunde))] {
        let mut d = division::Entity::find_by_id(id)
            .one(&db)
            .await
            .unwrap()
            .unwrap()
            .into_active_model();
        d.start_money = Set(Some(800));
        d.carry_over_from = Set(from);
        d.update(&db).await.unwrap();
    }
    let player = add_player(&db, "Qualifiziert").await;
    enroll(&db, player, vorrunde).await;
    enroll(&db, player, endrunde).await;
    PlayerService::set_paid(&db, vec![player], true)
        .await
        .unwrap();
    let paid = player::Entity::find_by_id(player)
        .one(&db)
        .await
        .unwrap()
        .unwrap();
    assert_eq!(paid.paid_amount, Some(800));
}

#[tokio::test]
async fn the_pronunciation_is_saved_and_can_be_removed() {
    let db = db().await;
    let named = player::Model {
        pronunciation: Some("Dang Tschiu".into()),
        ..data("Qiu")
    };
    let saved = PlayerService::save(&db, None, named, vec![]).await.unwrap();
    assert_eq!(saved.pronunciation.as_deref(), Some("Dang Tschiu"));

    let saved = PlayerService::save(&db, Some(saved.id), data("Qiu"), vec![])
        .await
        .unwrap();
    assert_eq!(saved.pronunciation, None);
}
