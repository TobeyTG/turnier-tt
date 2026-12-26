use sea_orm::entity::prelude::*;
use serde::{Deserialize, Serialize};

#[derive(Clone, Debug, PartialEq, DeriveEntityModel, Eq, Serialize, Deserialize, specta::Type)]
#[serde(rename = "HallTable")]
#[sea_orm(table_name = "hall_table")]
pub struct Model {
    #[sea_orm(primary_key, auto_increment = false)]
    pub number: i32,
    pub locked: bool,
    /// Where the table stands in the hall, from 0; `None` without a layout of its own.
    pub grid_column: Option<i32>,
    pub grid_row: Option<i32>,
}

#[derive(Copy, Clone, Debug, EnumIter, DeriveRelation)]
pub enum Relation {}

impl ActiveModelBehavior for ActiveModel {}
