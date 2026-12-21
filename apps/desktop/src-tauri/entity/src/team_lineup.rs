use sea_orm::entity::prelude::*;
use serde::{Deserialize, Serialize};

/// Who plays a place of a team match: `kind` `single` (place `number`) or `double` (double
/// `number`, with `player2`). `side` 1 is the home team (player1 of the match).
#[derive(Clone, Debug, PartialEq, DeriveEntityModel, Eq, Serialize, Deserialize, specta::Type)]
#[serde(rename = "TeamLineup")]
#[sea_orm(table_name = "team_lineup")]
pub struct Model {
    #[sea_orm(primary_key)]
    pub id: i32,
    pub match_id: i32,
    pub side: i32,
    pub kind: String,
    pub number: i32,
    pub player1: i32,
    pub player2: Option<i32>,
}

#[derive(Copy, Clone, Debug, EnumIter, DeriveRelation)]
pub enum Relation {}

impl ActiveModelBehavior for ActiveModel {}
