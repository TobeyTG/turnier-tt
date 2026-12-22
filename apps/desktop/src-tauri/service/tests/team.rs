mod common;

use ::entity::{division, r#match};
use common::*;
use rand::SeedableRng;
use rand::rngs::StdRng;
use sea_orm::*;
use service::team::{Lineup, TeamService};
use service::{GroupStageService, ResultService, StandingsService};

async fn team_class(db: &DatabaseConnection, system: &str, play_all: bool) -> i32 {
    division::ActiveModel {
        name: Set("Mannschaften".into()),
        division_type: Set(Some("team".into())),
        team_system: Set(Some(system.into())),
        play_all: Set(play_all),
        phase: Set(Some("group".into())),
        ..Default::default()
    }
    .insert(db)
    .await
    .unwrap()
    .id
}

async fn team(db: &DatabaseConnection, division: i32, name: &str, size: usize) -> (i32, Vec<i32>) {
    let mut players = Vec::new();
    for i in 0..size {
        players.push(add_player(db, &format!("{name}{i}")).await);
    }
    let id = TeamService::save(db, division, None, name.into(), None, players.clone())
        .await
        .unwrap();
    (id, players)
}

async fn only_match(db: &DatabaseConnection, division: i32) -> r#match::Model {
    r#match::Entity::find()
        .filter(r#match::Column::DivisionId.eq(division))
        .one(db)
        .await
        .unwrap()
        .unwrap()
}

#[tokio::test]
async fn a_team_match_is_played_game_by_game_to_the_win_point() {
    let db = db().await;
    let division = team_class(&db, "bundessystem", false).await;
    let (_, home) = team(&db, division, "TTC", 4).await;
    let (_, away) = team(&db, division, "TSV", 4).await;
    GroupStageService::setup(&db, division, 1, 2).await.unwrap();
    GroupStageService::draw(&db, division, &mut StdRng::seed_from_u64(1))
        .await
        .unwrap();
    let m = only_match(&db, division).await;
    let (home, away) = if TeamService::team_match(&db, m.id)
        .await
        .unwrap()
        .home
        .members[0]
        .id
        == home[0]
    {
        (home, away)
    } else {
        (away, home)
    };

    assert!(
        ResultService::enter_result(&db, m.id, "3 3 3")
            .await
            .is_err(),
        "a team match is not one result"
    );
    assert!(
        TeamService::enter_game(&db, m.id, 1, "3 3 3")
            .await
            .is_err(),
        "no game before the lineup"
    );
    let out_of_order = Lineup {
        singles: vec![home[1], home[0], home[2], home[3]],
        doubles: vec![],
    };
    assert!(
        TeamService::set_lineup(&db, m.id, 1, out_of_order)
            .await
            .is_err()
    );
    let twice = Lineup {
        singles: home.clone(),
        doubles: vec![(home[0], home[1]), (home[1], home[2])],
    };
    assert!(TeamService::set_lineup(&db, m.id, 1, twice).await.is_err());

    for (side, players) in [(1, &home), (2, &away)] {
        TeamService::set_lineup(
            &db,
            m.id,
            side,
            Lineup {
                singles: players.clone(),
                doubles: vec![(players[0], players[1]), (players[2], players[3])],
            },
        )
        .await
        .unwrap();
    }
    let view = TeamService::team_match(&db, m.id).await.unwrap();
    assert_eq!(view.games.len(), 10);
    assert_eq!(view.games[2].home[0].id, home[0], "game 3 is A1 – B2");
    assert_eq!(view.games[2].away[0].id, away[1]);

    // Home wins five, away one, then home the sixth: 6:1 ends it.
    for number in 1..=5 {
        TeamService::enter_game(&db, m.id, number, "5 5 5")
            .await
            .unwrap();
    }
    TeamService::enter_game(&db, m.id, 6, "-5 -5 -5")
        .await
        .unwrap();
    assert!(!only_match(&db, division).await.done);
    TeamService::enter_game(&db, m.id, 7, "5 -5 5 5")
        .await
        .unwrap();

    let done = only_match(&db, division).await;
    assert!(done.done);
    assert_eq!(done.winner, Some(view.home.team.id));
    assert_eq!(
        sets_of(&db, m.id).await,
        vec![(3, 0), (3, 0), (3, 0), (3, 0), (3, 0), (0, 3), (3, 1)]
    );
    let group = ::entity::group::Entity::find()
        .one(&db)
        .await
        .unwrap()
        .unwrap();
    let table = StandingsService::group(&db, group.id).await.unwrap();
    assert_eq!(table[0].player.id, view.home.team.id);
    assert_eq!(
        (table[0].record.sets_won, table[0].record.sets_lost),
        (6, 1)
    );
    assert_eq!(
        (table[0].record.balls_won, table[0].record.balls_lost),
        (18, 4)
    );
}

async fn line_up_both(db: &DatabaseConnection, match_id: i32) -> service::team::TeamMatch {
    let view = TeamService::team_match(db, match_id).await.unwrap();
    for (side, team) in [(1, &view.home), (2, &view.away)] {
        let p: Vec<i32> = team.members.iter().map(|p| p.id).collect();
        TeamService::set_lineup(
            db,
            match_id,
            side,
            Lineup {
                singles: p.clone(),
                doubles: vec![(p[0], p[1]), (p[2], p[3])],
            },
        )
        .await
        .unwrap();
    }
    view
}

#[tokio::test]
async fn playing_every_game_goes_past_the_win_point_and_can_end_even() {
    let db = db().await;
    let division = team_class(&db, "bundessystem", true).await;
    team(&db, division, "A", 4).await;
    team(&db, division, "B", 4).await;
    GroupStageService::setup(&db, division, 1, 2).await.unwrap();
    GroupStageService::draw(&db, division, &mut StdRng::seed_from_u64(1))
        .await
        .unwrap();
    let m = only_match(&db, division).await;
    line_up_both(&db, m.id).await;
    for number in 1..=6 {
        TeamService::enter_game(&db, m.id, number, "5 5 5")
            .await
            .unwrap();
    }
    assert!(
        !only_match(&db, division).await.done,
        "6:0, but every game is played"
    );
    for number in 7..=10 {
        TeamService::enter_game(&db, m.id, number, "-5 -5 -5")
            .await
            .unwrap();
    }
    assert!(only_match(&db, division).await.done);
    TeamService::enter_game(&db, m.id, 1, "-5 -5 -5")
        .await
        .unwrap();
    let even = only_match(&db, division).await;
    assert!(
        even.done && even.winner.is_none(),
        "corrected to 5:5, a draw"
    );
    let group = ::entity::group::Entity::find()
        .one(&db)
        .await
        .unwrap()
        .unwrap();
    let table = StandingsService::group(&db, group.id).await.unwrap();
    assert!(table.iter().all(|s| s.record.matches_drawn == 1));
}

#[tokio::test]
async fn a_team_that_does_not_play_loses_by_the_win_point() {
    let db = db().await;
    let division = team_class(&db, "bundessystem", false).await;
    team(&db, division, "A", 4).await;
    team(&db, division, "B", 4).await;
    GroupStageService::setup(&db, division, 1, 2).await.unwrap();
    GroupStageService::draw(&db, division, &mut StdRng::seed_from_u64(1))
        .await
        .unwrap();
    let m = only_match(&db, division).await;
    ResultService::enter_walkover(&db, m.id, service::Side::Player2)
        .await
        .unwrap();
    assert_eq!(sets_of(&db, m.id).await, vec![(0, 3); 6]);
}

#[tokio::test]
async fn a_short_handed_team_loses_the_games_it_cannot_fill() {
    let db = db().await;
    let division = team_class(&db, "bundessystem", true).await;
    team(&db, division, "A", 4).await;
    team(&db, division, "B", 4).await;
    GroupStageService::setup(&db, division, 1, 2).await.unwrap();
    GroupStageService::draw(&db, division, &mut StdRng::seed_from_u64(1))
        .await
        .unwrap();
    let m = only_match(&db, division).await;
    let view = line_up_both(&db, m.id).await;
    let three: Vec<i32> = view.home.members.iter().take(3).map(|p| p.id).collect();
    TeamService::set_lineup(
        &db,
        m.id,
        1,
        Lineup {
            singles: three.clone(),
            doubles: vec![(three[0], three[1])],
        },
    )
    .await
    .unwrap();

    let view = TeamService::team_match(&db, m.id).await.unwrap();
    let forfeits: Vec<_> = view.games.iter().filter(|g| g.forfeit).collect();
    assert!(!forfeits.is_empty());
    assert!(
        forfeits
            .iter()
            .all(|g| g.winner == Some(service::Side::Player2))
    );
    let open: Vec<i32> = view
        .games
        .iter()
        .filter(|g| !g.forfeit)
        .map(|g| g.number)
        .collect();
    TeamService::enter_game(&db, m.id, open[0], "5 5 5")
        .await
        .unwrap();
    assert!(
        TeamService::set_lineup(
            &db,
            m.id,
            1,
            Lineup {
                singles: three.clone(),
                doubles: vec![(three[0], three[2])],
            },
        )
        .await
        .is_err(),
        "the lineup is fixed once a game has a result"
    );
    for number in &open[1..] {
        TeamService::enter_game(&db, m.id, *number, "5 5 5")
            .await
            .unwrap();
    }
    let done = only_match(&db, division).await;
    assert!(done.done, "every game that can be played is played");
    assert_eq!(sets_of(&db, m.id).await.len(), 10);
    let balances = TeamService::balances(&db, division).await.unwrap();
    let wins: u32 = balances.iter().map(|b| b.singles_won + b.doubles_won).sum();
    let home_players: usize = view
        .games
        .iter()
        .filter(|g| !g.forfeit)
        .map(|g| g.home.len())
        .sum();
    assert_eq!(
        wins as usize, home_players,
        "kampflos games count for no player"
    );
}

#[tokio::test]
async fn a_ko_match_decided_by_lot_keeps_its_winner_through_corrections() {
    let db = db().await;
    let division = team_class(&db, "bundessystem", true).await;
    let (a, _) = team(&db, division, "A", 4).await;
    let (b, _) = team(&db, division, "B", 4).await;
    let m = add_match(&db, division, "ko", (Some(a), Some(b)), None).await;
    line_up_both(&db, m).await;
    for number in 1..=10 {
        let result = if number <= 5 { "5 5 5" } else { "-5 -5 -5" };
        TeamService::enter_game(&db, m, number, result)
            .await
            .unwrap();
    }
    let winner = get_match(&db, m).await.winner;
    assert!(winner.is_some(), "even in games and sets: decided by lot");
    for balls in 6..=9 {
        TeamService::enter_game(&db, m, 1, &format!("{balls} {balls} {balls}"))
            .await
            .unwrap();
        assert_eq!(get_match(&db, m).await.winner, winner);
    }
}
