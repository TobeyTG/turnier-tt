#![allow(dead_code)]

use ::entity::{division, r#match, player, player_division, set};
use migration::{Migrator, MigratorTrait};
use sea_orm::*;

pub async fn db() -> DatabaseConnection {
    let db = Database::connect("sqlite::memory:").await.unwrap();
    Migrator::up(&db, None).await.unwrap();
    db
}

pub async fn add_division(db: &DatabaseConnection, win_sets: Option<i32>) -> i32 {
    division::ActiveModel {
        name: Set("Herren".into()),
        win_sets: Set(win_sets),
        phase: Set(Some("group".into())),
        ..Default::default()
    }
    .insert(db)
    .await
    .unwrap()
    .id
}

pub async fn add_player(db: &DatabaseConnection, name: &str) -> i32 {
    player::ActiveModel {
        first_name: Set(name.into()),
        last_name: Set(name.into()),
        birth_year: Set(2000),
        ttr: Set(1500),
        gender: Set("men".into()),
        ..Default::default()
    }
    .insert(db)
    .await
    .unwrap()
    .id
}

pub async fn add_match(
    db: &DatabaseConnection,
    division_id: i32,
    match_type: &str,
    players: (Option<i32>, Option<i32>),
    parent: Option<i32>,
) -> i32 {
    r#match::ActiveModel {
        division_id: Set(Some(division_id)),
        match_type: Set(match_type.into()),
        player1: Set(players.0),
        player2: Set(players.1),
        parent_match_id: Set(parent),
        done: Set(false),
        ..Default::default()
    }
    .insert(db)
    .await
    .unwrap()
    .id
}

pub async fn get_match(db: &DatabaseConnection, id: i32) -> r#match::Model {
    r#match::Entity::find_by_id(id)
        .one(db)
        .await
        .unwrap()
        .unwrap()
}

pub async fn sets_of(db: &DatabaseConnection, match_id: i32) -> Vec<(i32, i32)> {
    set::Entity::find()
        .filter(set::Column::MatchId.eq(match_id))
        .order_by_asc(set::Column::SetNumber)
        .all(db)
        .await
        .unwrap()
        .into_iter()
        .map(|s| (s.player1_score, s.player2_score))
        .collect()
}

pub async fn phase(db: &DatabaseConnection, division_id: i32) -> Option<String> {
    division::Entity::find_by_id(division_id)
        .one(db)
        .await
        .unwrap()
        .unwrap()
        .phase
}

pub async fn add_player_with_club(
    db: &DatabaseConnection,
    name: &str,
    club: &str,
    ttr: i32,
) -> i32 {
    player::ActiveModel {
        first_name: Set(name.into()),
        last_name: Set(name.into()),
        club: Set(Some(club.into())),
        birth_year: Set(2000),
        ttr: Set(ttr),
        gender: Set("men".into()),
        ..Default::default()
    }
    .insert(db)
    .await
    .unwrap()
    .id
}

pub async fn enroll(db: &DatabaseConnection, player_id: i32, division_id: i32) {
    player_division::ActiveModel {
        player_id: Set(player_id),
        division_id: Set(division_id),
        is_present: Set(Some(true)),
        set_position: Set(None),
        partner_id: Set(None),
        withdrawn: Set(false),
        direct_ko: Set(false),
    }
    .insert(db)
    .await
    .unwrap();
}
