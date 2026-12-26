mod common;

use ::entity::{division, r#match, team_game, team_lineup};
use common::*;
use domain::score::Side;
use rand::rngs::StdRng;
use rand::{RngExt, SeedableRng};
use sea_orm::*;
use service::{
    KoDrawMode, KoError, KoService, KoSlot, MatchService, PlanSlot, ResultError, ResultService,
};

type Pair = (Option<i32>, Option<i32>);

async fn ko_matches(db: &DatabaseConnection, division_id: i32) -> Vec<r#match::Model> {
    r#match::Entity::find()
        .filter(r#match::Column::DivisionId.eq(division_id))
        .filter(r#match::Column::MatchType.eq("ko"))
        .order_by_asc(r#match::Column::Id)
        .all(db)
        .await
        .unwrap()
}

async fn first_round(db: &DatabaseConnection, division_id: i32) -> Vec<r#match::Model> {
    ko_matches(db, division_id)
        .await
        .into_iter()
        .filter(|m| m.round == Some(1) && m.bracket.is_none() && m.place == Some(1))
        .collect()
}

async fn division_of(
    db: &DatabaseConnection,
    players: i32,
    system: &str,
    all: bool,
) -> (i32, Vec<i32>) {
    let id = add_division(db, None).await;
    let mut active: division::ActiveModel = division::Entity::find_by_id(id)
        .one(db)
        .await
        .unwrap()
        .unwrap()
        .into();
    active.system = Set(system.into());
    active.play_out_all_ko_places = Set(Some(all));
    active.final_rematch = Set(true);
    active.update(db).await.unwrap();
    let mut ids = Vec::new();
    for i in 0..players {
        let p = add_player_with_club(db, &format!("P{i}"), "C", 2000 - i * 10).await;
        enroll(db, p, id).await;
        ids.push(p);
    }
    (id, ids)
}

async fn draw(db: &DatabaseConnection, division: i32, mode: KoDrawMode) {
    KoService::draw(db, division, mode, &mut StdRng::seed_from_u64(1))
        .await
        .unwrap();
}

async fn swap(
    db: &DatabaseConnection,
    division: i32,
    player: i32,
    m: i32,
    side: Side,
) -> Result<(), KoError> {
    KoService::place(db, division, player, Some(KoSlot { match_id: m, side })).await
}

/// A bracket without its ids: who is where, and what is decided.
async fn shape(db: &DatabaseConnection, division: i32) -> Vec<(Pair, bool, Option<i32>, bool)> {
    let mut result = Vec::new();
    for m in ko_matches(db, division).await {
        let sets = sets_of(db, m.id).await.len();
        assert_eq!(sets > 0, m.walkover && m.winner.is_some(), "sets of {m:?}");
        result.push(((m.player1, m.player2), m.done, m.winner, m.walkover));
    }
    result
}

#[tokio::test]
async fn swapping_gives_the_same_bracket_as_drawing_it_that_way() {
    for (players, system, all, withdrawn) in [
        (8, "ko", false, 0),
        (5, "ko", true, 0),
        (6, "ko", true, 1),
        (11, "ko", true, 2),
        (3, "double_ko", false, 0),
        (6, "double_ko", false, 1),
        (7, "double_ko", false, 2),
        (12, "double_ko", false, 3),
    ] {
        let db = db().await;
        let (division, ids) = division_of(&db, players, system, all).await;
        for &p in ids.iter().skip(1).take(withdrawn) {
            ResultService::withdraw(&db, division, p).await.unwrap();
        }
        draw(&db, division, KoDrawMode::Seeded).await;
        let mut rng = StdRng::seed_from_u64(players as u64);
        let mut swapped = 0;
        for _ in 0..25 {
            let round = first_round(&db, division).await;
            let player = ids[rng.random_range(0..ids.len())];
            let target = round[rng.random_range(0..round.len())].id;
            let side = if rng.random_bool(0.5) {
                Side::Player1
            } else {
                Side::Player2
            };
            let before = shape(&db, division).await;
            match swap(&db, division, player, target, side).await {
                Ok(()) => swapped += 1,
                Err(KoError::TwoByes) => assert_eq!(before, shape(&db, division).await),
                Err(err) => panic!("{players} {system}: {err}"),
            }
        }
        assert!(swapped > 5);
        let edited = shape(&db, division).await;
        let slots: Vec<Pair> = first_round(&db, division)
            .await
            .iter()
            .map(|m| (m.player1, m.player2))
            .collect();
        let mut placed: Vec<i32> = slots.iter().flat_map(|(a, b)| [*a, *b]).flatten().collect();
        placed.sort_unstable();
        assert_eq!(placed, ids, "everybody is in the bracket once");

        draw(&db, division, KoDrawMode::Empty).await;
        for (m, (a, b)) in first_round(&db, division).await.iter().zip(&slots) {
            for (player, side) in [(a, Side::Player1), (b, Side::Player2)] {
                if let Some(player) = player {
                    swap(&db, division, *player, m.id, side).await.unwrap();
                }
            }
        }
        assert!(!KoService::editing(&db, division).await.unwrap().setting);
        assert_eq!(
            edited,
            shape(&db, division).await,
            "{players} {system} {withdrawn}"
        );
    }
}

#[tokio::test]
async fn a_swap_keeps_times_and_sheets_of_the_other_matches() {
    let db = db().await;
    let (division, _) = division_of(&db, 7, "ko", false).await;
    draw(&db, division, KoDrawMode::Seeded).await;
    let round = first_round(&db, division).await;
    let bye = round.iter().find(|m| m.done).unwrap();
    let real: Vec<_> = round.iter().filter(|m| !m.done).collect();
    let slots = real
        .iter()
        .zip(1..)
        .map(|(m, table)| PlanSlot {
            match_id: m.id,
            at: Some("2026-12-27T10:00".into()),
            table: Some(table),
        })
        .collect();
    MatchService::plan(&db, slots).await.unwrap();
    let ids: Vec<i32> = real.iter().map(|m| m.id).collect();
    MatchService::mark_sheets_printed(&db, &ids).await.unwrap();
    team_lineup::ActiveModel {
        match_id: Set(real[0].id),
        side: Set(1),
        kind: Set("single".into()),
        number: Set(1),
        player1: Set(real[0].player1.unwrap()),
        ..Default::default()
    }
    .insert(&db)
    .await
    .unwrap();

    let mut others = Vec::new();
    for m in &real[1..] {
        others.push(get_match(&db, m.id).await);
    }

    // A player moves onto the bye: the bye goes where they were, and so does the time.
    let side = if bye.player1.is_none() {
        Side::Player1
    } else {
        Side::Player2
    };
    swap(&db, division, real[0].player1.unwrap(), bye.id, side)
        .await
        .unwrap();
    let left = get_match(&db, real[0].id).await;
    assert!(left.done && left.planned_at.is_none() && !left.sheet_printed);
    assert_eq!(left.winner, real[0].player2);
    let filled = get_match(&db, bye.id).await;
    assert!(!filled.done && filled.winner.is_none());
    assert_eq!(filled.planned_table, Some(1));
    for m in &others {
        assert_eq!(&get_match(&db, m.id).await, m);
        assert!(m.sheet_printed);
    }
    assert_eq!(team_lineup::Entity::find().count(&db).await.unwrap(), 0);
}

#[tokio::test]
async fn running_and_played_matches_are_locked_and_byes_with_them() {
    let db = db().await;
    let (division, _) = division_of(&db, 6, "ko", false).await;
    draw(&db, division, KoDrawMode::Seeded).await;
    let round = first_round(&db, division).await;
    let real: Vec<_> = round.iter().filter(|m| !m.done).collect();
    let bye = round.iter().find(|m| m.done).unwrap();
    assert!(
        KoService::editing(&db, division)
            .await
            .unwrap()
            .locked
            .is_empty()
    );

    MatchService::assign_table(&db, real[0].id, Some("1".into()))
        .await
        .unwrap();
    assert_eq!(
        KoService::editing(&db, division).await.unwrap().locked,
        [real[0].id]
    );
    let err = swap(
        &db,
        division,
        real[1].player1.unwrap(),
        real[0].id,
        Side::Player1,
    )
    .await
    .unwrap_err();
    assert!(matches!(err, KoError::Started));
    // The two others can still change.
    let side = if bye.player1.is_none() {
        Side::Player1
    } else {
        Side::Player2
    };
    swap(&db, division, real[1].player1.unwrap(), bye.id, side)
        .await
        .unwrap();

    ResultService::enter_result(&db, real[0].id, "1 2 3")
        .await
        .unwrap();
    assert_eq!(
        KoService::editing(&db, division).await.unwrap().locked,
        [real[0].id]
    );
    // The winner meets a player who had a bye: once that runs, the bye is locked too.
    let next = ko_matches(&db, division)
        .await
        .into_iter()
        .find(|m| m.round == Some(2) && m.player1.is_some() && m.player2.is_some() && !m.done)
        .unwrap();
    MatchService::assign_table(&db, next.id, Some("1".into()))
        .await
        .unwrap();
    let expected: Vec<i32> = first_round(&db, division)
        .await
        .iter()
        .filter(|m| m.id == real[0].id || m.parent_match_id == Some(next.id))
        .map(|m| m.id)
        .collect();
    let locked = KoService::editing(&db, division).await.unwrap().locked;
    assert_eq!(locked, expected, "both matches leading there");
}

#[tokio::test]
async fn an_empty_bracket_waits_until_everybody_is_placed() {
    let db = db().await;
    let (division, ids) = division_of(&db, 6, "ko", false).await;
    let stranger = add_player(&db, "Fremd").await;
    draw(&db, division, KoDrawMode::Empty).await;
    let round = first_round(&db, division).await;
    assert!(KoService::editing(&db, division).await.unwrap().setting);
    let open = || async {
        MatchService::get_all_matches_not_done(&db)
            .await
            .unwrap()
            .len()
    };

    let err = swap(&db, division, stranger, round[0].id, Side::Player1)
        .await
        .unwrap_err();
    assert!(matches!(err, KoError::NotQualified));
    for (p, (m, side)) in ids.iter().zip([
        (0, Side::Player1),
        (0, Side::Player2),
        (1, Side::Player1),
        (1, Side::Player2),
        (2, Side::Player1),
    ]) {
        swap(&db, division, *p, round[m].id, side).await.unwrap();
    }
    assert_eq!(open().await, 0, "nothing is in the queue yet");
    assert!(
        MatchService::assign_table(&db, round[0].id, Some("1".into()))
            .await
            .is_err()
    );
    let err = ResultService::enter_result(&db, round[0].id, "1 2 3")
        .await
        .unwrap_err();
    assert!(matches!(err, ResultError::BracketNotSet));
    // Somebody withdraws: their match waits as well.
    ResultService::withdraw(&db, division, ids[0])
        .await
        .unwrap();
    assert!(!get_match(&db, round[0].id).await.done);

    // The last one next to the fifth would leave a match without anybody: still being set.
    swap(&db, division, ids[5], round[2].id, Side::Player2)
        .await
        .unwrap();
    assert!(KoService::editing(&db, division).await.unwrap().setting);
    // Back to the list, and in again.
    KoService::place(&db, division, ids[5], None).await.unwrap();
    swap(&db, division, ids[5], round[3].id, Side::Player2)
        .await
        .unwrap();
    assert!(!KoService::editing(&db, division).await.unwrap().setting);
    assert!(open().await > 0);
    let first = get_match(&db, round[0].id).await;
    assert!(first.done && first.winner == Some(ids[1]), "kampflos");
    let err = KoService::place(&db, division, ids[5], None)
        .await
        .unwrap_err();
    assert!(matches!(err, KoError::NotInFirstRound));
}

/// The next opponent has withdrawn, and the loser goes on to a match for the places whose other
/// side stays empty: the result is taken all the same.
#[tokio::test]
async fn a_result_counts_when_the_next_opponent_withdrew_and_a_bye_waits_for_the_loser() {
    let db = db().await;
    let (division, ids) = division_of(&db, 6, "ko", true).await;
    draw(&db, division, KoDrawMode::Seeded).await;
    ResultService::withdraw(&db, division, ids[0])
        .await
        .unwrap();
    for m in first_round(&db, division).await.iter().filter(|m| !m.done) {
        ResultService::enter_result(&db, m.id, "1 2 3")
            .await
            .unwrap();
    }
}

#[tokio::test]
async fn a_walkover_after_the_call_comes_back_without_its_table_and_games() {
    let db = db().await;
    let (division, _) = division_of(&db, 4, "ko", false).await;
    draw(&db, division, KoDrawMode::Seeded).await;
    let round = first_round(&db, division).await;
    let (called, other) = (&round[0], &round[1]);
    MatchService::assign_table(&db, called.id, Some("3".into()))
        .await
        .unwrap();
    team_game::ActiveModel {
        match_id: Set(called.id),
        number: Set(1),
        sets: Set("11:1 11:1 11:1".into()),
        winner: Set(1),
        home: Set("A".into()),
        away: Set("B".into()),
        ..Default::default()
    }
    .insert(&db)
    .await
    .unwrap();
    ResultService::withdraw(&db, division, called.player1.unwrap())
        .await
        .unwrap();
    swap(
        &db,
        division,
        called.player1.unwrap(),
        other.id,
        Side::Player1,
    )
    .await
    .unwrap();
    let open = get_match(&db, called.id).await;
    assert!(!open.done);
    assert_eq!((open.table_name, open.match_date), (None, None));
    assert_eq!(team_game::Entity::find().count(&db).await.unwrap(), 0);
}

#[tokio::test]
async fn late_changes_are_noticed_before_a_hand_set_bracket_starts() {
    let db = db().await;
    let (division, ids) = division_of(&db, 4, "ko", false).await;
    draw(&db, division, KoDrawMode::Empty).await;
    let round = first_round(&db, division).await;
    let slots = [
        (round[0].id, Side::Player1),
        (round[0].id, Side::Player2),
        (round[1].id, Side::Player1),
        (round[1].id, Side::Player2),
    ];
    for (p, (m, side)) in ids.iter().zip(slots).take(3) {
        swap(&db, division, *p, m, side).await.unwrap();
    }
    let game = add_match(&db, division, "group", (Some(ids[0]), Some(ids[1])), None).await;
    let err = swap(&db, division, ids[3], slots[3].0, slots[3].1)
        .await
        .unwrap_err();
    assert!(matches!(err, KoError::GroupStageOpen));
    r#match::Entity::delete_by_id(game).exec(&db).await.unwrap();

    let late = add_player(&db, "Spaet").await;
    enroll(&db, late, division).await;
    let err = swap(&db, division, ids[3], slots[3].0, slots[3].1)
        .await
        .unwrap_err();
    assert!(matches!(err, KoError::BracketTooSmall));
}

#[tokio::test]
async fn somebody_without_a_partner_does_not_hold_up_a_doubles_bracket() {
    let db = db().await;
    let (division, ids) = division_of(&db, 4, "ko", false).await;
    let mut active: division::ActiveModel = division::Entity::find_by_id(division)
        .one(&db)
        .await
        .unwrap()
        .unwrap()
        .into();
    active.division_type = Set(Some("double".into()));
    active.update(&db).await.unwrap();
    for pair in ids.chunks(2) {
        service::PlayerDivisionService::pair(&db, division, pair[0], pair[1])
            .await
            .unwrap();
    }
    draw(&db, division, KoDrawMode::Empty).await;
    let late = add_player(&db, "Spaet").await;
    enroll(&db, late, division).await;
    let m = first_round(&db, division).await[0].id;
    swap(&db, division, ids[0], m, Side::Player1).await.unwrap();
    let err = swap(&db, division, late, m, Side::Player2)
        .await
        .unwrap_err();
    assert!(matches!(err, KoError::NotQualified));
    swap(&db, division, ids[2], m, Side::Player2).await.unwrap();
    assert!(!KoService::editing(&db, division).await.unwrap().setting);
}
