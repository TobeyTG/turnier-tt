mod common;

use ::entity::{player, player_division};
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
