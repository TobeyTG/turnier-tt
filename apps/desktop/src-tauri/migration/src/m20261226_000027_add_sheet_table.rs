use sea_orm_migration::prelude::*;

/// The table on the printed score sheet: called to another one, the match needs a new sheet.
#[derive(DeriveMigrationName)]
pub struct Migration;

#[async_trait::async_trait]
impl MigrationTrait for Migration {
    async fn up(&self, manager: &SchemaManager) -> Result<(), DbErr> {
        manager
            .alter_table(
                Table::alter()
                    .table(Match::Table)
                    .add_column(ColumnDef::new(Match::SheetTable).string())
                    .to_owned(),
            )
            .await
    }

    async fn down(&self, manager: &SchemaManager) -> Result<(), DbErr> {
        manager
            .alter_table(
                Table::alter()
                    .table(Match::Table)
                    .drop_column(Match::SheetTable)
                    .to_owned(),
            )
            .await
    }
}

#[derive(DeriveIden)]
enum Match {
    Table,
    SheetTable,
}
