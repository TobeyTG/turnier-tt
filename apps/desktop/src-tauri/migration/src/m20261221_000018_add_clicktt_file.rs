use sea_orm_migration::prelude::*;

/// The participant file from click-TT, kept to write the results back into it.
#[derive(DeriveMigrationName)]
pub struct Migration;

#[async_trait::async_trait]
impl MigrationTrait for Migration {
    async fn up(&self, manager: &SchemaManager) -> Result<(), DbErr> {
        manager
            .alter_table(
                Table::alter()
                    .table(Tournament::Table)
                    .add_column(ColumnDef::new(Tournament::ClickttFile).text().null())
                    .to_owned(),
            )
            .await
    }

    async fn down(&self, manager: &SchemaManager) -> Result<(), DbErr> {
        manager
            .alter_table(
                Table::alter()
                    .table(Tournament::Table)
                    .drop_column(Tournament::ClickttFile)
                    .to_owned(),
            )
            .await
    }
}

#[derive(DeriveIden)]
enum Tournament {
    Table,
    ClickttFile,
}
