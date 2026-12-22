use sea_orm_migration::prelude::*;

/// An Endrunde takes over the Vorrunde matches of players who meet again.
#[derive(DeriveMigrationName)]
pub struct Migration;

#[async_trait::async_trait]
impl MigrationTrait for Migration {
    async fn up(&self, manager: &SchemaManager) -> Result<(), DbErr> {
        manager
            .alter_table(
                Table::alter()
                    .table(Division::Table)
                    .add_column(ColumnDef::new(Division::CarryOverFrom).integer().null())
                    .to_owned(),
            )
            .await?;
        manager
            .alter_table(
                Table::alter()
                    .table(Match::Table)
                    .add_column(ColumnDef::new(Match::CarriedFrom).integer().null())
                    .to_owned(),
            )
            .await
    }

    async fn down(&self, manager: &SchemaManager) -> Result<(), DbErr> {
        manager
            .alter_table(
                Table::alter()
                    .table(Match::Table)
                    .drop_column(Match::CarriedFrom)
                    .to_owned(),
            )
            .await?;
        manager
            .alter_table(
                Table::alter()
                    .table(Division::Table)
                    .drop_column(Division::CarryOverFrom)
                    .to_owned(),
            )
            .await
    }
}

#[derive(DeriveIden)]
enum Division {
    Table,
    CarryOverFrom,
}

#[derive(DeriveIden)]
enum Match {
    Table,
    CarriedFrom,
}
