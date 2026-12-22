use sea_orm_migration::prelude::*;

/// The address of the Turnier-TT Live server, for clubs that run their own.
#[derive(DeriveMigrationName)]
pub struct Migration;

#[async_trait::async_trait]
impl MigrationTrait for Migration {
    async fn up(&self, manager: &SchemaManager) -> Result<(), DbErr> {
        manager
            .alter_table(
                Table::alter()
                    .table(Tournament::Table)
                    .add_column(
                        ColumnDef::new(Tournament::LiveUrl)
                            .string()
                            .not_null()
                            .default(""),
                    )
                    .to_owned(),
            )
            .await
    }

    async fn down(&self, manager: &SchemaManager) -> Result<(), DbErr> {
        manager
            .alter_table(
                Table::alter()
                    .table(Tournament::Table)
                    .drop_column(Tournament::LiveUrl)
                    .to_owned(),
            )
            .await
    }
}

#[derive(DeriveIden)]
enum Tournament {
    Table,
    LiveUrl,
}
