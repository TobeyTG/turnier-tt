use sea_orm::entity::prelude::*;
use serde::{Deserialize, Serialize};

/// A player of the imported nuLiga/click-TT list, to register from.
#[derive(Clone, Debug, PartialEq, DeriveEntityModel, Eq, Serialize, Deserialize, specta::Type)]
#[serde(rename = "RosterPlayer")]
#[sea_orm(table_name = "roster")]
pub struct Model {
    #[sea_orm(primary_key)]
    #[serde(default)]
    pub id: i32,
    pub first_name: String,
    pub last_name: String,
    pub club: Option<String>,
    pub birth_year: Option<i32>,
    pub ttr: Option<i32>,
    /// `men` or `woman`, like a player.
    pub gender: Option<String>,
}

#[derive(Copy, Clone, Debug, EnumIter, DeriveRelation)]
pub enum Relation {}

impl ActiveModelBehavior for ActiveModel {}
