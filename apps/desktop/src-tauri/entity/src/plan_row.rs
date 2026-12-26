use sea_orm::entity::prelude::*;
use serde::{Deserialize, Serialize};

/// A row of the Zeitplan that is there without a match in it.
#[derive(Clone, Debug, PartialEq, DeriveEntityModel, Eq, Serialize, Deserialize)]
#[sea_orm(table_name = "plan_row")]
pub struct Model {
    /// Local `YYYY-MM-DDTHH:MM`, like `match.planned_at`.
    #[sea_orm(primary_key, auto_increment = false)]
    pub at: String,
}

#[derive(Copy, Clone, Debug, EnumIter, DeriveRelation)]
pub enum Relation {}

impl ActiveModelBehavior for ActiveModel {}
