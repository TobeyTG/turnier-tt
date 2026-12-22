use sea_orm_migration::prelude::*;

/// Directly qualified for the KO stage: skips the group draw and enters the bracket as a top seed.
#[derive(DeriveMigrationName)]
pub struct Migration;

#[async_trait::async_trait]
impl MigrationTrait for Migration {
    async fn up(&self, manager: &SchemaManager) -> Result<(), DbErr> {
        manager
            .alter_table(
                Table::alter()
                    .table(PlayerDivision::Table)
                    .add_column(
                        ColumnDef::new(PlayerDivision::DirectKo)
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
                    .table(PlayerDivision::Table)
                    .drop_column(PlayerDivision::DirectKo)
                    .to_owned(),
            )
            .await
    }
}

#[derive(DeriveIden)]
enum PlayerDivision {
    Table,
    DirectKo,
}
