use sea_orm_migration::prelude::*;

/// The class is played in the MKTT Cup-System instead of groups and KO.
#[derive(DeriveMigrationName)]
pub struct Migration;

#[async_trait::async_trait]
impl MigrationTrait for Migration {
    async fn up(&self, manager: &SchemaManager) -> Result<(), DbErr> {
        manager
            .alter_table(
                Table::alter()
                    .table(Division::Table)
                    .add_column(
                        ColumnDef::new(Division::CupSystem)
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
                    .table(Division::Table)
                    .drop_column(Division::CupSystem)
                    .to_owned(),
            )
            .await
    }
}

#[derive(DeriveIden)]
enum Division {
    Table,
    CupSystem,
}
