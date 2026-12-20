use sea_orm_migration::prelude::*;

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
                        ColumnDef::new(Tournament::SyncToken)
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
                    .drop_column(Tournament::SyncToken)
                    .to_owned(),
            )
            .await
    }
}

#[derive(DeriveIden)]
enum Tournament {
    Table,
    SyncToken,
}
