use sea_orm_migration::prelude::*;

#[derive(DeriveMigrationName)]
pub struct Migration;

#[async_trait::async_trait]
impl MigrationTrait for Migration {
    async fn up(&self, manager: &SchemaManager) -> Result<(), DbErr> {
        manager
            .create_table(
                Table::create()
                    .table(Set::Table)
                    .if_not_exists()
                    .col(
                        ColumnDef::new(Set::Id)
                            .integer()
                            .not_null()
                            .primary_key()
                            .auto_increment(),
                    )
                    .col(ColumnDef::new(Set::MatchId).integer().not_null())
                    .col(ColumnDef::new(Set::SetNumber).integer().not_null())
                    .col(ColumnDef::new(Set::Player1Score).integer().not_null())
                    .col(ColumnDef::new(Set::Player2Score).integer().not_null())
                    .foreign_key(
                        ForeignKey::create()
                            .name("fk_match")
                            .from(Set::Table, Set::MatchId)
                            .to(Match::Table, Match::Id)
                            .on_delete(ForeignKeyAction::Cascade),
                    )
                    .to_owned(),
            )
            .await?;

        Ok(())
    }

    async fn down(&self, manager: &SchemaManager) -> Result<(), DbErr> {
        manager
            .drop_table(Table::drop().table(Set::Table).to_owned())
            .await?;

        Ok(())
    }
}

#[derive(DeriveIden)]
pub enum Set {
    Table,
    Id,
    MatchId,
    SetNumber,
    Player1Score,
    Player2Score,
}

#[derive(DeriveIden)]
pub enum Match {
    Table,
    Id,
}
