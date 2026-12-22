use sea_orm_migration::prelude::*;

/// A player who withdrew (injury) loses every remaining match by walkover.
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
                        ColumnDef::new(PlayerDivision::Withdrawn)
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
                    .drop_column(PlayerDivision::Withdrawn)
                    .to_owned(),
            )
            .await
    }
}

#[derive(DeriveIden)]
enum PlayerDivision {
    Table,
    Withdrawn,
}
