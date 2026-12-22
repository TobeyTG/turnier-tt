use sea_orm_migration::prelude::*;

/// How long a match of the class takes, for the schedule; empty means by the winning sets.
#[derive(DeriveMigrationName)]
pub struct Migration;

#[async_trait::async_trait]
impl MigrationTrait for Migration {
    async fn up(&self, manager: &SchemaManager) -> Result<(), DbErr> {
        manager
            .alter_table(
                Table::alter()
                    .table(Division::Table)
                    .add_column(ColumnDef::new(Division::MatchMinutes).integer().null())
                    .to_owned(),
            )
            .await
    }

    async fn down(&self, manager: &SchemaManager) -> Result<(), DbErr> {
        manager
            .alter_table(
                Table::alter()
                    .table(Division::Table)
                    .drop_column(Division::MatchMinutes)
                    .to_owned(),
            )
            .await
    }
}

#[derive(DeriveIden)]
enum Division {
    Table,
    MatchMinutes,
}
