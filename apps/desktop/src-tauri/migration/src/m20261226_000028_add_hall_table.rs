use sea_orm_migration::prelude::*;

/// What the hall knows about a table: whether it is locked and where it stands. A table without
/// a row is free to use and stands in the order of the numbers.
#[derive(DeriveMigrationName)]
pub struct Migration;

#[async_trait::async_trait]
impl MigrationTrait for Migration {
    async fn up(&self, manager: &SchemaManager) -> Result<(), DbErr> {
        manager
            .create_table(
                Table::create()
                    .table(HallTable::Table)
                    .if_not_exists()
                    .col(
                        ColumnDef::new(HallTable::Number)
                            .integer()
                            .not_null()
                            .primary_key(),
                    )
                    .col(
                        ColumnDef::new(HallTable::Locked)
                            .boolean()
                            .not_null()
                            .default(false),
                    )
                    .col(ColumnDef::new(HallTable::GridColumn).integer())
                    .col(ColumnDef::new(HallTable::GridRow).integer())
                    .to_owned(),
            )
            .await
    }

    async fn down(&self, manager: &SchemaManager) -> Result<(), DbErr> {
        manager
            .drop_table(Table::drop().table(HallTable::Table).to_owned())
            .await
    }
}

#[derive(DeriveIden)]
enum HallTable {
    Table,
    Number,
    Locked,
    GridColumn,
    GridRow,
}
