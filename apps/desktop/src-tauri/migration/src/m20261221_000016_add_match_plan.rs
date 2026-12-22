use sea_orm_migration::prelude::*;

/// The Zeitplan: when and at which table a match is planned.
#[derive(DeriveMigrationName)]
pub struct Migration;

#[async_trait::async_trait]
impl MigrationTrait for Migration {
    async fn up(&self, manager: &SchemaManager) -> Result<(), DbErr> {
        manager
            .alter_table(
                Table::alter()
                    .table(Match::Table)
                    .add_column(ColumnDef::new(Match::PlannedAt).string().null())
                    .to_owned(),
            )
            .await?;
        manager
            .alter_table(
                Table::alter()
                    .table(Match::Table)
                    .add_column(ColumnDef::new(Match::PlannedTable).integer().null())
                    .to_owned(),
            )
            .await
    }

    async fn down(&self, manager: &SchemaManager) -> Result<(), DbErr> {
        for column in [Match::PlannedAt, Match::PlannedTable] {
            manager
                .alter_table(
                    Table::alter()
                        .table(Match::Table)
                        .drop_column(column)
                        .to_owned(),
                )
                .await?;
        }
        Ok(())
    }
}

#[derive(DeriveIden)]
enum Match {
    Table,
    PlannedAt,
    PlannedTable,
}
