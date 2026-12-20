use sea_orm_migration::prelude::*;

/// Whether the score sheet of a match was printed, so "Zettel" can offer only the new ones.
#[derive(DeriveMigrationName)]
pub struct Migration;

#[async_trait::async_trait]
impl MigrationTrait for Migration {
    async fn up(&self, manager: &SchemaManager) -> Result<(), DbErr> {
        manager
            .alter_table(
                Table::alter()
                    .table(Match::Table)
                    .add_column(
                        ColumnDef::new(Match::SheetPrinted)
                            .boolean()
                            .not_null()
                            .default(false),
                    )
                    .to_owned(),
            )
            .await
    }

    async fn down(&self, manager: &SchemaManager) -> Result<(), DbErr> {
        manager
            .alter_table(
                Table::alter()
                    .table(Match::Table)
                    .drop_column(Match::SheetPrinted)
                    .to_owned(),
            )
            .await
    }
}

#[derive(DeriveIden)]
enum Match {
    Table,
    SheetPrinted,
}
