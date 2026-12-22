mod common;

use ::entity::{division, r#match, set};
use common::*;
use rand::SeedableRng;
use rand::rngs::StdRng;
use sea_orm::*;
use service::{
    GroupStageService, KoDrawMode, KoError, KoService, PlayerDivisionService, ResultService,
};

async fn ko_matches(db: &DatabaseConnection, division_id: i32) -> Vec<r#match::Model> {
    r#match::Entity::find()
        .filter(r#match::Column::DivisionId.eq(division_id))
        .filter(r#match::Column::MatchType.eq("ko"))
        .order_by_asc(r#match::Column::Id)
        .all(db)
        .await
        .unwrap()
}

async fn play_group_stage(db: &DatabaseConnection, division_id: i32) {
    let open = r#match::Entity::find()
        .filter(r#match::Column::DivisionId.eq(division_id))
        .filter(r#match::Column::MatchType.eq("group"))
        .all(db)
        .await
        .unwrap();
    for m in open {
        ResultService::enter_result(db, m.id, "1 2 3")
            .await
            .unwrap();
    }
}

#[tokio::test]
async fn without_groups_all_players_enter_and_byes_are_resolved() {
    let db = db().await;
    let division = add_division(&db, None).await;
    for i in 0..5 {
        let p = add_player_with_club(&db, &format!("P{i}"), "C", 1000 + i * 100).await;
        enroll(&db, p, division).await;
    }
    let entrants = KoService::entrants(&db, division).await.unwrap();
    assert_eq!(
        entrants.iter().map(|e| e.player.ttr).collect::<Vec<_>>(),
        vec![1400, 1300, 1200, 1100, 1000]
    );

    KoService::draw(
        &db,
        division,
        KoDrawMode::Seeded,
        &mut StdRng::seed_from_u64(1),
    )
    .await
    .unwrap();
    let matches = ko_matches(&db, division).await;
    assert_eq!(matches.len(), 7);
    let first_round: Vec<_> = matches.iter().filter(|m| m.round == Some(1)).collect();
    assert_eq!(first_round.len(), 4);
    let byes: Vec<_> = first_round.iter().filter(|m| m.done).collect();
    assert_eq!(byes.len(), 3);
    for bye in byes {
        let parent = matches
            .iter()
            .find(|m| Some(m.id) == bye.parent_match_id)
            .unwrap();
        assert!(parent.player1 == bye.winner || parent.player2 == bye.winner);
    }
    let d = division::Entity::find_by_id(division)
        .one(&db)
        .await
        .unwrap()
        .unwrap();
    assert_eq!(d.phase.as_deref(), Some("ko"));
}

#[tokio::test]
async fn group_qualifiers_enter_and_the_bracket_can_be_played_to_the_end() {
    let db = db().await;
    let division = add_division(&db, None).await;
    for i in 0..9 {
        let p = add_player_with_club(&db, &format!("P{i}"), &format!("C{i}"), 1000 + i * 10).await;
        enroll(&db, p, division).await;
    }
    GroupStageService::setup(&db, division, 3, 2).await.unwrap();
    GroupStageService::draw(&db, division, &mut StdRng::seed_from_u64(2))
        .await
        .unwrap();

    let err = KoService::draw(
        &db,
        division,
        KoDrawMode::Seeded,
        &mut StdRng::seed_from_u64(1),
    )
    .await
    .unwrap_err();
    assert!(matches!(err, KoError::GroupStageOpen));

    play_group_stage(&db, division).await;
    let entrants = KoService::entrants(&db, division).await.unwrap();
    assert_eq!(entrants.len(), 6);
    assert!(entrants.iter().all(|e| e.place <= 2 && e.group.is_some()));

    KoService::draw(
        &db,
        division,
        KoDrawMode::Seeded,
        &mut StdRng::seed_from_u64(1),
    )
    .await
    .unwrap();
    loop {
        let open: Vec<_> = ko_matches(&db, division)
            .await
            .into_iter()
            .filter(|m| !m.done && m.player1.is_some() && m.player2.is_some())
            .collect();
        if open.is_empty() {
            break;
        }
        for m in open {
            ResultService::enter_result(&db, m.id, "1 2 3")
                .await
                .unwrap();
        }
    }
    let matches = ko_matches(&db, division).await;
    assert!(matches.iter().all(|m| m.done), "every KO match is decided");
    assert!(matches[0].parent_match_id.is_none() && matches[0].winner.is_some());
}

#[tokio::test]
async fn drawing_again_replaces_the_bracket_and_its_sets() {
    let db = db().await;
    let division = add_division(&db, None).await;
    for i in 0..4 {
        let p = add_player(&db, &format!("P{i}")).await;
        enroll(&db, p, division).await;
    }
    KoService::draw(
        &db,
        division,
        KoDrawMode::Random,
        &mut StdRng::seed_from_u64(1),
    )
    .await
    .unwrap();
    let semi = ko_matches(&db, division)
        .await
        .into_iter()
        .find(|m| m.round == Some(1))
        .unwrap();
    ResultService::enter_result(&db, semi.id, "1 2 3")
        .await
        .unwrap();

    KoService::draw(
        &db,
        division,
        KoDrawMode::Random,
        &mut StdRng::seed_from_u64(2),
    )
    .await
    .unwrap();
    assert_eq!(ko_matches(&db, division).await.len(), 3);
    assert_eq!(set::Entity::find().count(&db).await.unwrap(), 0);

    KoService::delete(&db, division).await.unwrap();
    assert!(ko_matches(&db, division).await.is_empty());
}

#[tokio::test]
async fn one_player_is_not_enough() {
    let db = db().await;
    let division = add_division(&db, None).await;
    let p = add_player(&db, "Solo").await;
    enroll(&db, p, division).await;
    let err = KoService::draw(
        &db,
        division,
        KoDrawMode::Seeded,
        &mut StdRng::seed_from_u64(1),
    )
    .await
    .unwrap_err();
    assert!(matches!(err, KoError::TooFewPlayers));
}

async fn play_third_place(db: &DatabaseConnection, division_id: i32, on: bool) {
    let mut active: division::ActiveModel = division::Entity::find_by_id(division_id)
        .one(db)
        .await
        .unwrap()
        .unwrap()
        .into();
    active.play_out_third_place = Set(Some(on));
    active.update(db).await.unwrap();
}

#[tokio::test]
async fn the_semifinal_losers_play_for_third_place() {
    let db = db().await;
    let division = add_division(&db, None).await;
    play_third_place(&db, division, true).await;
    for i in 0..4 {
        let p = add_player_with_club(&db, &format!("P{i}"), &format!("C{i}"), 1000 + i * 100).await;
        enroll(&db, p, division).await;
    }
    let mut rng = StdRng::seed_from_u64(7);
    KoService::draw(&db, division, KoDrawMode::Seeded, &mut rng)
        .await
        .unwrap();

    let matches = ko_matches(&db, division).await;
    let third = matches
        .iter()
        .find(|m| m.third_place)
        .expect("a match for 3rd place");
    assert_eq!(third.parent_match_id, None);
    let semis: Vec<_> = matches
        .iter()
        .filter(|m| m.parent_match_id.is_some())
        .collect();
    assert_eq!(semis.len(), 2);

    ResultService::enter_result(&db, semis[0].id, "1 2 3")
        .await
        .unwrap();
    ResultService::enter_result(&db, semis[1].id, "-1 -2 -3")
        .await
        .unwrap();
    let third = get_match(&db, third.id).await;
    assert_eq!(
        third.player1, semis[0].player2,
        "loser of the first semifinal"
    );
    assert_eq!(
        third.player2, semis[1].player1,
        "loser of the second semifinal"
    );

    ResultService::enter_result(&db, third.id, "1 2 3")
        .await
        .unwrap();
    let err = ResultService::enter_result(&db, semis[0].id, "-1 -2 -3")
        .await
        .unwrap_err();
    assert!(matches!(err, service::ResultError::NextMatchPlayed));
}

#[tokio::test]
async fn no_match_for_third_place_unless_the_division_plays_one() {
    let db = db().await;
    let division = add_division(&db, None).await;
    for i in 0..4 {
        let p = add_player_with_club(&db, &format!("P{i}"), "C", 1000 + i).await;
        enroll(&db, p, division).await;
    }
    let mut rng = StdRng::seed_from_u64(7);
    KoService::draw(&db, division, KoDrawMode::Seeded, &mut rng)
        .await
        .unwrap();
    assert!(
        ko_matches(&db, division)
            .await
            .iter()
            .all(|m| !m.third_place)
    );
}

#[tokio::test]
async fn direct_qualifiers_skip_the_groups_and_get_the_top_seeds() {
    let db = db().await;
    let division = add_division(&db, None).await;
    let mut ids = Vec::new();
    for i in 0..6 {
        let p = add_player_with_club(&db, &format!("P{i}"), &format!("C{i}"), 1000 + i * 10).await;
        enroll(&db, p, division).await;
        ids.push(p);
    }
    let star = ids[0];
    PlayerDivisionService::set_direct_ko(&db, division, star, true)
        .await
        .unwrap();
    assert!(
        GroupStageService::players_without_group(&db, division)
            .await
            .unwrap()
            .iter()
            .all(|p| p.player.id != star)
    );
    GroupStageService::setup(&db, division, 1, 3).await.unwrap();
    GroupStageService::draw(&db, division, &mut StdRng::seed_from_u64(2))
        .await
        .unwrap();
    play_group_stage(&db, division).await;

    let entrants = KoService::entrants(&db, division).await.unwrap();
    assert_eq!(entrants.len(), 4);
    assert_eq!(entrants[0].player.id, star);
    assert_eq!(entrants[0].group, None);
    assert!(entrants[1..].iter().all(|e| e.player.id != star));
}

#[tokio::test]
async fn all_places_are_played_out_even_with_byes() {
    let db = db().await;
    let division = add_division(&db, None).await;
    let mut d: division::ActiveModel = division::Entity::find_by_id(division)
        .one(&db)
        .await
        .unwrap()
        .unwrap()
        .into();
    d.play_out_all_ko_places = Set(Some(true));
    d.update(&db).await.unwrap();
    for i in 0..6 {
        let p = add_player_with_club(&db, &format!("P{i}"), "C", 1000 + i * 100).await;
        enroll(&db, p, division).await;
    }
    KoService::draw(
        &db,
        division,
        KoDrawMode::Seeded,
        &mut StdRng::seed_from_u64(1),
    )
    .await
    .unwrap();
    // 8-bracket: main (7) + 3rd (1) + 5–8 (2 + 5th + 7th).
    assert_eq!(ko_matches(&db, division).await.len(), 12);

    loop {
        let playable: Vec<_> = ko_matches(&db, division)
            .await
            .into_iter()
            .filter(|m| !m.done && m.player1.is_some() && m.player2.is_some())
            .collect();
        if playable.is_empty() {
            break;
        }
        for m in playable {
            ResultService::enter_result(&db, m.id, "1 2 3")
                .await
                .unwrap();
        }
    }

    let matches = ko_matches(&db, division).await;
    assert!(matches.iter().all(|m| m.done));
    let mut places = Vec::new();
    for root in matches.iter().filter(|m| m.parent_match_id.is_none()) {
        let place = root.place.unwrap();
        if let Some(winner) = root.winner {
            places.push((place, winner));
        }
        let loser = [root.player1, root.player2]
            .into_iter()
            .flatten()
            .find(|p| Some(*p) != root.winner);
        if let Some(loser) = loser {
            places.push((place + 1, loser));
        }
    }
    places.sort();
    assert_eq!(
        places.iter().map(|(p, _)| *p).collect::<Vec<_>>(),
        vec![1, 2, 3, 4, 5, 6]
    );
    let mut players: Vec<_> = places.iter().map(|(_, id)| *id).collect();
    players.sort();
    players.dedup();
    assert_eq!(players.len(), 6);
}

async fn double_ko(db: &DatabaseConnection, players: i32, rematch: bool) -> i32 {
    let division = add_division(db, None).await;
    let mut active: division::ActiveModel = division::Entity::find_by_id(division)
        .one(db)
        .await
        .unwrap()
        .unwrap()
        .into();
    active.system = Set("double_ko".into());
    active.final_rematch = Set(rematch);
    active.update(db).await.unwrap();
    for i in 0..players {
        let p = add_player_with_club(db, &format!("P{i}"), &format!("C{i}"), 1000 + i * 100).await;
        enroll(db, p, division).await;
    }
    KoService::draw(
        db,
        division,
        KoDrawMode::Seeded,
        &mut StdRng::seed_from_u64(7),
    )
    .await
    .unwrap();
    division
}

/// Plays every playable match: the first slot wins, except in the final.
async fn play_out(db: &DatabaseConnection, division: i32, final_result: &str) {
    loop {
        let Some(m) = ko_matches(db, division)
            .await
            .into_iter()
            .find(|m| !m.done && m.player1.is_some() && m.player2.is_some())
        else {
            return;
        };
        let result = if m.bracket.as_deref() == Some("final") {
            final_result
        } else {
            "1 2 3"
        };
        ResultService::enter_result(db, m.id, result).await.unwrap();
    }
}

fn losses(matches: &[r#match::Model]) -> std::collections::HashMap<i32, u32> {
    let mut losses = std::collections::HashMap::new();
    for m in matches.iter().filter(|m| m.done) {
        if let (Some(p1), Some(p2), Some(winner)) = (m.player1, m.player2, m.winner) {
            *losses
                .entry(if winner == p1 { p2 } else { p1 })
                .or_insert(0) += 1;
        }
    }
    losses
}

#[tokio::test]
async fn double_ko_eliminates_after_two_losses_and_plays_the_rematch() {
    let db = db().await;
    let division = double_ko(&db, 6, true).await;
    play_out(&db, division, "-1 -2 -3").await;

    let matches = ko_matches(&db, division).await;
    assert!(matches.iter().all(|m| m.done), "every match is decided");
    let rematch = matches
        .iter()
        .find(|m| m.bracket.as_deref() == Some("rematch"))
        .unwrap();
    assert!(
        rematch.player1.is_some() && rematch.player2.is_some(),
        "the rematch was needed"
    );
    let champion = rematch.winner.unwrap();
    let losses = losses(&matches);
    assert_eq!(losses.get(&champion), Some(&1));
    assert_eq!(losses.len(), 6);
    assert!(
        losses
            .iter()
            .filter(|(p, _)| **p != champion)
            .all(|(_, n)| *n == 2)
    );
}

#[tokio::test]
async fn double_ko_final_once_and_a_corrected_final_reopens_the_rematch() {
    let db = db().await;
    let once = double_ko(&db, 5, false).await;
    play_out(&db, once, "-1 -2 -3").await;
    let matches = ko_matches(&db, once).await;
    assert!(matches.iter().all(|m| m.done));
    assert!(
        !matches
            .iter()
            .any(|m| m.bracket.as_deref() == Some("rematch"))
    );
    let final_match = matches
        .iter()
        .find(|m| m.bracket.as_deref() == Some("final"))
        .unwrap();
    assert_eq!(losses(&matches).get(&final_match.winner.unwrap()), Some(&1));

    let division = double_ko(&db, 8, true).await;
    play_out(&db, division, "1 2 3").await;
    let matches = ko_matches(&db, division).await;
    let final_match = matches
        .iter()
        .find(|m| m.bracket.as_deref() == Some("final"))
        .unwrap();
    let rematch = matches
        .iter()
        .find(|m| m.bracket.as_deref() == Some("rematch"))
        .unwrap();
    assert!(
        rematch.done && rematch.player2.is_none(),
        "no rematch when the unbeaten player wins"
    );
    assert_eq!(rematch.winner, final_match.player1);

    ResultService::enter_result(&db, final_match.id, "-1 -2 -3")
        .await
        .unwrap();
    let rematch = get_match(&db, rematch.id).await;
    assert!(!rematch.done);
    assert_eq!(
        (rematch.player1, rematch.player2),
        (final_match.player2, final_match.player1)
    );
}

#[tokio::test]
async fn a_withdrawn_player_is_drawn_and_loses_the_first_round_kampflos() {
    let db = db().await;
    let division = add_division(&db, None).await;
    let mut players = Vec::new();
    for i in 0..4 {
        let p = add_player_with_club(&db, &format!("P{i}"), "C", 1000 + i * 100).await;
        enroll(&db, p, division).await;
        players.push(p);
    }
    ResultService::withdraw(&db, division, players[0])
        .await
        .unwrap();
    KoService::draw(
        &db,
        division,
        KoDrawMode::Seeded,
        &mut StdRng::seed_from_u64(1),
    )
    .await
    .unwrap();
    let matches = ko_matches(&db, division).await;
    let first = matches
        .iter()
        .find(|m| m.player1 == Some(players[0]) || m.player2 == Some(players[0]))
        .unwrap();
    assert!(first.done && first.walkover);
    assert_ne!(first.winner, Some(players[0]));
    assert!(
        matches
            .iter()
            .any(|m| !m.done && (m.player1 == first.winner || m.player2 == first.winner)),
        "the opponent went on"
    );
}

#[tokio::test]
async fn two_withdrawn_players_drawn_together_give_the_next_match_a_bye() {
    let db = db().await;
    let division = add_division(&db, None).await;
    let mut players = Vec::new();
    for i in 0..4 {
        let p = add_player_with_club(&db, &format!("P{i}"), "C", 1000 + i * 100).await;
        enroll(&db, p, division).await;
        players.push(p);
    }
    // Seeded: the strongest (P3) meets the weakest (P0).
    for p in [players[0], players[3]] {
        ResultService::withdraw(&db, division, p).await.unwrap();
    }
    KoService::draw(
        &db,
        division,
        KoDrawMode::Seeded,
        &mut StdRng::seed_from_u64(1),
    )
    .await
    .unwrap();
    let matches = ko_matches(&db, division).await;
    let void = matches
        .iter()
        .find(|m| m.player1 == Some(players[3]) || m.player2 == Some(players[3]))
        .unwrap();
    assert!(void.done && void.walkover && void.winner.is_none());
    let semi = matches
        .iter()
        .find(|m| m.round == void.round && m.id != void.id)
        .unwrap();
    ResultService::enter_result(&db, semi.id, "1 2 3")
        .await
        .unwrap();
    let final_ = get_match(&db, void.parent_match_id.unwrap()).await;
    assert!(final_.done, "the final is a bye");
    assert_eq!(final_.winner, get_match(&db, semi.id).await.winner);
}
