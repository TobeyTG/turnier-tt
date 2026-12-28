use ::entity::{division, player, player_division};
use migration::{Migrator, MigratorTrait};
use rand::{SeedableRng, rngs::StdRng};
use sea_orm::*;
use service::{GroupStageService, PlayerDivisionService, PlayerService};

async fn db() -> DatabaseConnection {
    let db = Database::connect("sqlite::memory:").await.unwrap();
    Migrator::up(&db, None).await.unwrap();
    db
}

async fn division(db: &DatabaseConnection, kind: &str) -> i32 {
    division::ActiveModel {
        name: Set(format!("{kind} A")),
        division_type: Set(Some(kind.into())),
        win_sets: Set(Some(3)),
        ..Default::default()
    }
    .insert(db)
    .await
    .unwrap()
    .id
}

async fn player(
    db: &DatabaseConnection,
    last: &str,
    gender: &str,
    ttr: i32,
    division_id: i32,
) -> i32 {
    let id = player::ActiveModel {
        first_name: Set("Test".into()),
        last_name: Set(last.into()),
        club: Set(Some(format!("TTC {last}"))),
        birth_year: Set(1990),
        ttr: Set(ttr),
        gender: Set(gender.into()),
        ..Default::default()
    }
    .insert(db)
    .await
    .unwrap()
    .id;
    player_division::ActiveModel {
        player_id: Set(id),
        division_id: Set(division_id),
        ..Default::default()
    }
    .insert(db)
    .await
    .unwrap();
    id
}

fn error(err: DbErr) -> String {
    match err {
        DbErr::Custom(message) => message,
        other => panic!("unexpected error {other:?}"),
    }
}

#[tokio::test]
async fn pairs_become_one_participant_seeded_by_both_ttrs() {
    let db = db().await;
    let d = division(&db, "double").await;
    let a = player(&db, "A", "men", 1500, d).await;
    let b = player(&db, "B", "men", 1500, d).await;
    let c = player(&db, "C", "men", 2000, d).await;
    let e = player(&db, "E", "men", 900, d).await;

    PlayerDivisionService::pair(&db, d, a, b).await.unwrap();
    PlayerDivisionService::pair(&db, d, c, e).await.unwrap();

    let participants = PlayerDivisionService::participants(&db, d).await.unwrap();
    let pairs: Vec<(i32, Option<i32>)> = participants
        .iter()
        .map(|p| (p.player.id, p.partner.as_ref().map(|x| x.id)))
        .collect();
    assert_eq!(
        pairs,
        vec![(a, Some(b)), (c, Some(e))],
        "3000 TTR before 2900"
    );
}

#[tokio::test]
async fn pairing_is_checked() {
    let db = db().await;
    let d = division(&db, "mixed").await;
    let single = division(&db, "single").await;
    let man = player(&db, "M", "men", 1500, d).await;
    let man2 = player(&db, "N", "men", 1500, d).await;
    let woman = player(&db, "W", "woman", 1500, d).await;
    let other = player(&db, "S", "men", 1500, single).await;

    let err = PlayerDivisionService::pair(&db, d, man, man2)
        .await
        .unwrap_err();
    assert_eq!(error(err), "Im Mixed spielt eine Frau mit einem Mann");
    let err = PlayerDivisionService::pair(&db, d, man, other)
        .await
        .unwrap_err();
    assert_eq!(
        error(err),
        "Beide Spieler müssen in der Spielklasse gemeldet sein"
    );
    let err = PlayerDivisionService::pair(&db, d, man, man)
        .await
        .unwrap_err();
    assert_eq!(error(err), "Ein Spieler kann nicht mit sich selbst spielen");

    PlayerDivisionService::pair(&db, d, man, woman)
        .await
        .unwrap();
    let err = PlayerDivisionService::pair(&db, d, man2, woman)
        .await
        .unwrap_err();
    assert_eq!(
        error(err),
        "Beide Spieler müssen in der Spielklasse gemeldet sein"
    );

    let err = PlayerDivisionService::pair(&db, single, other, man)
        .await
        .unwrap_err();
    assert_eq!(error(err), "Paare gibt es nur im Doppel und Mixed");
}

#[tokio::test]
async fn the_draw_waits_for_every_partner_and_then_freezes_the_pairs() {
    let db = db().await;
    let d = division(&db, "double").await;
    let ids = [
        player(&db, "A", "men", 1500, d).await,
        player(&db, "B", "men", 1400, d).await,
        player(&db, "C", "men", 1300, d).await,
        player(&db, "D", "men", 1200, d).await,
        player(&db, "E", "men", 1100, d).await,
    ];
    GroupStageService::setup(&db, d, 1, 2).await.unwrap();
    let mut rng = StdRng::seed_from_u64(1);

    PlayerDivisionService::pair(&db, d, ids[0], ids[1])
        .await
        .unwrap();
    let err = GroupStageService::draw(&db, d, &mut rng).await.unwrap_err();
    assert_eq!(error(err), "3 Spieler haben noch keinen Partner");

    PlayerDivisionService::pair(&db, d, ids[2], ids[3])
        .await
        .unwrap();
    let err = GroupStageService::draw(&db, d, &mut rng).await.unwrap_err();
    assert_eq!(error(err), "1 Spieler hat noch keinen Partner");

    PlayerService::delete_player_by_id(&db, ids[4])
        .await
        .unwrap();
    GroupStageService::draw(&db, d, &mut rng).await.unwrap();
    let err = PlayerDivisionService::unpair(&db, d, ids[0])
        .await
        .unwrap_err();
    assert!(error(err).contains("schon ausgelost"));

    // Neither unticking nor deleting the partner may split a drawn pair.
    let partner = player::Entity::find_by_id(ids[1])
        .one(&db)
        .await
        .unwrap()
        .unwrap();
    let err = PlayerService::save(&db, Some(ids[1]), partner, vec![])
        .await
        .unwrap_err();
    assert!(error(err).contains("schon ausgelost"));
    let err = PlayerService::delete_player_by_id(&db, ids[1])
        .await
        .unwrap_err();
    assert!(error(err).contains("schon ausgelost"));
}

#[tokio::test]
async fn splitting_saving_and_deleting_keep_every_player_registered_once() {
    let db = db().await;
    let d = division(&db, "double").await;
    let a = player(&db, "A", "men", 1500, d).await;
    let b = player(&db, "B", "men", 1500, d).await;
    let registered = |db: DatabaseConnection| async move {
        let mut ids: Vec<i32> = PlayerDivisionService::participants(&db, d)
            .await
            .unwrap()
            .into_iter()
            .flat_map(|p| [Some(p.player.id), p.partner.map(|x| x.id)])
            .flatten()
            .collect();
        ids.sort();
        ids
    };

    PlayerDivisionService::pair(&db, d, a, b).await.unwrap();
    PlayerDivisionService::unpair(&db, d, a).await.unwrap();
    assert_eq!(registered(db.clone()).await, vec![a, b]);
    assert_eq!(
        PlayerDivisionService::participants(&db, d)
            .await
            .unwrap()
            .len(),
        2
    );

    // Saving the partner with the division still ticked must not register them a second time.
    PlayerDivisionService::pair(&db, d, a, b).await.unwrap();
    let partner = player::Entity::find_by_id(b)
        .one(&db)
        .await
        .unwrap()
        .unwrap();
    PlayerService::save(&db, Some(b), partner.clone(), vec![d])
        .await
        .unwrap();
    assert_eq!(
        PlayerDivisionService::participants(&db, d)
            .await
            .unwrap()
            .len(),
        1
    );

    // Unticking the division takes the partner out of the pair.
    PlayerService::save(&db, Some(b), partner, vec![])
        .await
        .unwrap();
    assert_eq!(registered(db.clone()).await, vec![a]);

    // Deleting the registered half leaves the partner on their own.
    PlayerDivisionService::pair(&db, d, a, player(&db, "C", "men", 1, d).await)
        .await
        .unwrap();
    PlayerService::delete_player_by_id(&db, a).await.unwrap();
    let left = PlayerDivisionService::participants(&db, d).await.unwrap();
    assert_eq!(left.len(), 1);
    assert!(left[0].partner.is_none());
}
