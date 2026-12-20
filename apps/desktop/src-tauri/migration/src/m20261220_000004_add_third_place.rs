use sea_orm_migration::prelude::*;

/// The KO match for 3rd place, played by the losers of the semifinals.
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
                        ColumnDef::new(Match::ThirdPlace)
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
                    .drop_column(Match::ThirdPlace)
                    .to_owned(),
            )
            .await
    }
}

#[derive(DeriveIden)]
enum Match {
    Table,
    ThirdPlace,
}
