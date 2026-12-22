use sea_orm_migration::prelude::*;

/// A doubles or mixed pair is one registration: the player plus their partner.
#[derive(DeriveMigrationName)]
pub struct Migration;

#[async_trait::async_trait]
impl MigrationTrait for Migration {
    async fn up(&self, manager: &SchemaManager) -> Result<(), DbErr> {
        manager
            .alter_table(
                Table::alter()
                    .table(PlayerDivision::Table)
                    .add_column(ColumnDef::new(PlayerDivision::PartnerId).integer().null())
                    .to_owned(),
            )
            .await
    }

    async fn down(&self, manager: &SchemaManager) -> Result<(), DbErr> {
        manager
            .alter_table(
                Table::alter()
                    .table(PlayerDivision::Table)
                    .drop_column(PlayerDivision::PartnerId)
                    .to_owned(),
            )
            .await
    }
}

#[derive(DeriveIden)]
enum PlayerDivision {
    Table,
    PartnerId,
}
