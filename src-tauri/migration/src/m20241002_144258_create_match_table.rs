use sea_orm_migration::prelude::*;

#[derive(DeriveMigrationName)]
pub struct Migration;

#[async_trait::async_trait]
impl MigrationTrait for Migration {
    async fn up(&self, manager: &SchemaManager) -> Result<(), DbErr> {
        manager
            .create_table(
                Table::create()
                    .table(Match::Table)
                    .if_not_exists()
                    .col(
                        ColumnDef::new(Match::Id)
                            .unsigned()
                            .not_null()
                            .primary_key()
                            .auto_increment(),
                    )
                    .col(ColumnDef::new(Match::Player1).unsigned().null())
                    .col(ColumnDef::new(Match::Player2).unsigned().null())
                    .col(ColumnDef::new(Match::DivisionId).unsigned().null())
                    .col(ColumnDef::new(Match::GroupId).unsigned().null())
                    .col(ColumnDef::new(Match::MatchDate).string().null())
                    .col(ColumnDef::new(Match::TableName).string().null())
                    .col(ColumnDef::new(Match::MatchType).string().not_null())
                    .col(ColumnDef::new(Match::Winner).unsigned().null())
                    .col(ColumnDef::new(Match::ParentMatchId).unsigned().null())
                    .col(ColumnDef::new(Match::Round).integer().null())
                    .col(
                        ColumnDef::new(Match::Done)
                            .boolean()
                            .not_null()
                            .default(false),
                    )
                    .foreign_key(
                        ForeignKey::create()
                            .name("fk_player1")
                            .from(Match::Table, Match::Player1)
                            .to(Player::Table, Player::Id)
                            .on_delete(ForeignKeyAction::Cascade),
                    )
                    .foreign_key(
                        ForeignKey::create()
                            .name("fk_player2")
                            .from(Match::Table, Match::Player2)
                            .to(Player::Table, Player::Id)
                            .on_delete(ForeignKeyAction::Cascade),
                    )
                    .foreign_key(
                        ForeignKey::create()
                            .name("fk_division")
                            .from(Match::Table, Match::DivisionId)
                            .to(Division::Table, Division::Id)
                            .on_delete(ForeignKeyAction::Cascade),
                    )
                    .foreign_key(
                        ForeignKey::create()
                            .name("fk_group")
                            .from(Match::Table, Match::GroupId)
                            .to(Group::Table, Group::Id)
                            .on_delete(ForeignKeyAction::SetNull),
                    )
                    .to_owned(),
            )
            .await?;

        Ok(())
    }

    async fn down(&self, manager: &SchemaManager) -> Result<(), DbErr> {
        manager
            .drop_table(Table::drop().table(Match::Table).to_owned())
            .await?;

        Ok(())
    }
}

#[derive(DeriveIden)]
pub enum Match {
    Table,
    Id,
    Player1,
    Player2,
    DivisionId,
    GroupId,
    MatchDate,
    TableName,
    Done,
    MatchType,
    Winner,
    Round,
    ParentMatchId,
}

#[derive(DeriveIden)]
pub enum Player {
    Table,
    Id,
}

#[derive(DeriveIden)]
pub enum Division {
    Table,
    Id,
}

#[derive(DeriveIden)]
pub enum Group {
    Table,
    Id,
}
