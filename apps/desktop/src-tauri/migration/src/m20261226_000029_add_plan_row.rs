use sea_orm_migration::prelude::*;

/// Rows of the Zeitplan that were added by hand or lost their last match.
#[derive(DeriveMigrationName)]
pub struct Migration;

#[async_trait::async_trait]
impl MigrationTrait for Migration {
    async fn up(&self, manager: &SchemaManager) -> Result<(), DbErr> {
        manager
            .create_table(
                Table::create()
                    .table(PlanRow::Table)
                    .if_not_exists()
                    .col(
                        ColumnDef::new(PlanRow::At)
                            .string()
                            .not_null()
                            .primary_key(),
                    )
                    .to_owned(),
            )
            .await
    }

    async fn down(&self, manager: &SchemaManager) -> Result<(), DbErr> {
        manager
            .drop_table(Table::drop().table(PlanRow::Table).to_owned())
            .await
    }
}

#[derive(DeriveIden)]
enum PlanRow {
    Table,
    At,
}
