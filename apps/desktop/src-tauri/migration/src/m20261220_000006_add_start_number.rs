use sea_orm_migration::prelude::*;

/// Start numbers identify players at the desk and in the hall.
#[derive(DeriveMigrationName)]
pub struct Migration;

#[async_trait::async_trait]
impl MigrationTrait for Migration {
    async fn up(&self, manager: &SchemaManager) -> Result<(), DbErr> {
        manager
            .alter_table(
                Table::alter()
                    .table(Player::Table)
                    .add_column(ColumnDef::new(Player::StartNumber).integer().null())
                    .to_owned(),
            )
            .await
    }

    async fn down(&self, manager: &SchemaManager) -> Result<(), DbErr> {
        manager
            .alter_table(
                Table::alter()
                    .table(Player::Table)
                    .drop_column(Player::StartNumber)
                    .to_owned(),
            )
            .await
    }
}

#[derive(DeriveIden)]
enum Player {
    Table,
    StartNumber,
}
