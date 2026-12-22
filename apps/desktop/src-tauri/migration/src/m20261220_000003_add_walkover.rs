use sea_orm_migration::prelude::*;

/// Marks matches won without playing (w.o.); their sets are stored as 11:0.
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
                        ColumnDef::new(Match::Walkover)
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
                    .drop_column(Match::Walkover)
                    .to_owned(),
            )
            .await
    }
}

#[derive(DeriveIden)]
enum Match {
    Table,
    Walkover,
}
