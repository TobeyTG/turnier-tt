use sea_orm_migration::prelude::*;

/// Team tournaments: a team is a player row with members; each team match has a lineup per side
/// and the results of its games.
#[derive(DeriveMigrationName)]
pub struct Migration;

#[async_trait::async_trait]
impl MigrationTrait for Migration {
    async fn up(&self, manager: &SchemaManager) -> Result<(), DbErr> {
        manager
            .alter_table(
                Table::alter()
                    .table(Player::Table)
                    .add_column(
                        ColumnDef::new(Player::Team)
                            .boolean()
                            .not_null()
                            .default(false),
                    )
                    .to_owned(),
            )
            .await?;
        manager
            .alter_table(
                Table::alter()
                    .table(Division::Table)
                    .add_column(ColumnDef::new(Division::TeamSystem).string().null())
                    .to_owned(),
            )
            .await?;
        manager
            .alter_table(
                Table::alter()
                    .table(Division::Table)
                    .add_column(
                        ColumnDef::new(Division::PlayAll)
                            .boolean()
                            .not_null()
                            .default(false),
                    )
                    .to_owned(),
            )
            .await?;
        manager
            .create_table(
                Table::create()
                    .table(TeamMember::Table)
                    .col(
                        ColumnDef::new(TeamMember::Id)
                            .integer()
                            .not_null()
                            .auto_increment()
                            .primary_key(),
                    )
                    .col(ColumnDef::new(TeamMember::TeamId).integer().not_null())
                    .col(ColumnDef::new(TeamMember::PlayerId).integer().not_null())
                    .col(ColumnDef::new(TeamMember::Position).integer().not_null())
                    .foreign_key(
                        ForeignKey::create()
                            .name("fk_team_member_team")
                            .from(TeamMember::Table, TeamMember::TeamId)
                            .to(Player::Table, Player::Id)
                            .on_delete(ForeignKeyAction::Cascade),
                    )
                    .foreign_key(
                        ForeignKey::create()
                            .name("fk_team_member_player")
                            .from(TeamMember::Table, TeamMember::PlayerId)
                            .to(Player::Table, Player::Id)
                            .on_delete(ForeignKeyAction::Cascade),
                    )
                    .to_owned(),
            )
            .await?;
        manager
            .create_table(
                Table::create()
                    .table(TeamLineup::Table)
                    .col(
                        ColumnDef::new(TeamLineup::Id)
                            .integer()
                            .not_null()
                            .auto_increment()
                            .primary_key(),
                    )
                    .col(ColumnDef::new(TeamLineup::MatchId).integer().not_null())
                    .col(ColumnDef::new(TeamLineup::Side).integer().not_null())
                    .col(ColumnDef::new(TeamLineup::Kind).string().not_null())
                    .col(ColumnDef::new(TeamLineup::Number).integer().not_null())
                    .col(ColumnDef::new(TeamLineup::Player1).integer().not_null())
                    .col(ColumnDef::new(TeamLineup::Player2).integer().null())
                    .foreign_key(
                        ForeignKey::create()
                            .name("fk_team_lineup_match")
                            .from(TeamLineup::Table, TeamLineup::MatchId)
                            .to(Match::Table, Match::Id)
                            .on_delete(ForeignKeyAction::Cascade),
                    )
                    .to_owned(),
            )
            .await?;
        manager
            .create_table(
                Table::create()
                    .table(TeamGame::Table)
                    .col(
                        ColumnDef::new(TeamGame::Id)
                            .integer()
                            .not_null()
                            .auto_increment()
                            .primary_key(),
                    )
                    .col(ColumnDef::new(TeamGame::MatchId).integer().not_null())
                    .col(ColumnDef::new(TeamGame::Number).integer().not_null())
                    .col(ColumnDef::new(TeamGame::Sets).string().not_null())
                    .col(ColumnDef::new(TeamGame::Winner).integer().not_null())
                    .foreign_key(
                        ForeignKey::create()
                            .name("fk_team_game_match")
                            .from(TeamGame::Table, TeamGame::MatchId)
                            .to(Match::Table, Match::Id)
                            .on_delete(ForeignKeyAction::Cascade),
                    )
                    .to_owned(),
            )
            .await
    }

    async fn down(&self, manager: &SchemaManager) -> Result<(), DbErr> {
        for table in [
            TeamGame::Table.into_iden(),
            TeamLineup::Table.into_iden(),
            TeamMember::Table.into_iden(),
        ] {
            manager
                .drop_table(Table::drop().table(table).to_owned())
                .await?;
        }
        manager
            .alter_table(
                Table::alter()
                    .table(Division::Table)
                    .drop_column(Division::PlayAll)
                    .to_owned(),
            )
            .await?;
        manager
            .alter_table(
                Table::alter()
                    .table(Division::Table)
                    .drop_column(Division::TeamSystem)
                    .to_owned(),
            )
            .await?;
        manager
            .alter_table(
                Table::alter()
                    .table(Player::Table)
                    .drop_column(Player::Team)
                    .to_owned(),
            )
            .await
    }
}

#[derive(DeriveIden)]
enum Player {
    Table,
    Id,
    Team,
}

#[derive(DeriveIden)]
enum Division {
    Table,
    TeamSystem,
    PlayAll,
}

#[derive(DeriveIden)]
enum Match {
    Table,
    Id,
}

#[derive(DeriveIden)]
enum TeamMember {
    Table,
    Id,
    TeamId,
    PlayerId,
    Position,
}

#[derive(DeriveIden)]
enum TeamLineup {
    Table,
    Id,
    MatchId,
    Side,
    Kind,
    Number,
    Player1,
    Player2,
}

#[derive(DeriveIden)]
enum TeamGame {
    Table,
    Id,
    MatchId,
    Number,
    Sets,
    Winner,
}
