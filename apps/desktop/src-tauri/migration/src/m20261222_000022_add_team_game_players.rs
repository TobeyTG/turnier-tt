use sea_orm_migration::prelude::*;

/// Turnier-TT Live shows who played each game of a team match without knowing the systems.
#[derive(DeriveMigrationName)]
pub struct Migration;

#[async_trait::async_trait]
impl MigrationTrait for Migration {
    async fn up(&self, manager: &SchemaManager) -> Result<(), DbErr> {
        for column in [TeamGame::Home, TeamGame::Away] {
            manager
                .alter_table(
                    Table::alter()
                        .table(TeamGame::Table)
                        .add_column(ColumnDef::new(column).string().not_null().default(""))
                        .to_owned(),
                )
                .await?;
        }
        Ok(())
    }

    async fn down(&self, manager: &SchemaManager) -> Result<(), DbErr> {
        for column in [TeamGame::Home, TeamGame::Away] {
            manager
                .alter_table(
                    Table::alter()
                        .table(TeamGame::Table)
                        .drop_column(column)
                        .to_owned(),
                )
                .await?;
        }
        Ok(())
    }
}

#[derive(DeriveIden)]
enum TeamGame {
    Table,
    Home,
    Away,
}
