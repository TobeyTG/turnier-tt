use sea_orm_migration::prelude::*;

/// Playing out places below the final: where a KO match's loser goes on, and the best place a
/// bracket's final decides (1 for the main bracket, 3 for the match for 3rd place, 5 for 5–8 …).
#[derive(DeriveMigrationName)]
pub struct Migration;

#[async_trait::async_trait]
impl MigrationTrait for Migration {
    async fn up(&self, manager: &SchemaManager) -> Result<(), DbErr> {
        for column in [Match::LoserMatchId, Match::Place] {
            manager
                .alter_table(
                    Table::alter()
                        .table(Match::Table)
                        .add_column(ColumnDef::new(column).integer().null())
                        .to_owned(),
                )
                .await?;
        }
        Ok(())
    }

    async fn down(&self, manager: &SchemaManager) -> Result<(), DbErr> {
        for column in [Match::LoserMatchId, Match::Place] {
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
    LoserMatchId,
    Place,
}
