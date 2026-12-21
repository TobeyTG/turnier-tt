use sea_orm_migration::prelude::*;

/// One system per class (groups_ko, groups, ko, double_ko, cup) instead of the Cup switch, and
/// the losers bracket and finals of the double KO.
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
                        ColumnDef::new(Division::System)
                            .string()
                            .not_null()
                            .default("groups_ko"),
                    )
                    .to_owned(),
            )
            .await?;
        manager
            .alter_table(
                Table::alter()
                    .table(Division::Table)
                    .add_column(
                        ColumnDef::new(Division::FinalRematch)
                            .boolean()
                            .not_null()
                            .default(false),
                    )
                    .to_owned(),
            )
            .await?;
        manager
            .get_connection()
            .execute_unprepared(
                "UPDATE division SET system = 'cup', phase = 'cup' WHERE cup_system",
            )
            .await?;
        manager
            .alter_table(
                Table::alter()
                    .table(Division::Table)
                    .drop_column(Division::CupSystem)
                    .to_owned(),
            )
            .await?;
        manager
            .alter_table(
                Table::alter()
                    .table(Match::Table)
                    .add_column(ColumnDef::new(Match::Bracket).string().null())
                    .to_owned(),
            )
            .await
    }

    async fn down(&self, manager: &SchemaManager) -> Result<(), DbErr> {
        manager
            .alter_table(
                Table::alter()
                    .table(Match::Table)
                    .drop_column(Match::Bracket)
                    .to_owned(),
            )
            .await?;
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
            .await?;
        manager
            .get_connection()
            .execute_unprepared("UPDATE division SET cup_system = (system = 'cup')")
            .await?;
        for column in [Division::System, Division::FinalRematch] {
            manager
                .alter_table(
                    Table::alter()
                        .table(Division::Table)
                        .drop_column(column)
                        .to_owned(),
                )
                .await?;
        }
        Ok(())
    }
}

#[derive(DeriveIden)]
enum Division {
    Table,
    System,
    FinalRematch,
    CupSystem,
}

#[derive(DeriveIden)]
enum Match {
    Table,
    Bracket,
}
