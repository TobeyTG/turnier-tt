use sea_orm::entity::prelude::*;
use serde::{Deserialize, Serialize};

/// The result of game `number` (1-based, in the order of the system) of a team match.
#[derive(Clone, Debug, PartialEq, DeriveEntityModel, Eq, Serialize, Deserialize, specta::Type)]
#[serde(rename = "TeamGame")]
#[sea_orm(table_name = "team_game")]
pub struct Model {
    #[sea_orm(primary_key)]
    pub id: i32,
    pub match_id: i32,
    pub number: i32,
    /// Like `11:7 9:11 11:5`, home first.
    pub sets: String,
    /// 1 home, 2 away.
    pub winner: i32,
    /// Who played, like `Anna Berg / Carl Dorn`.
    pub home: String,
    pub away: String,
}

#[derive(Copy, Clone, Debug, EnumIter, DeriveRelation)]
pub enum Relation {}

impl ActiveModelBehavior for ActiveModel {}
