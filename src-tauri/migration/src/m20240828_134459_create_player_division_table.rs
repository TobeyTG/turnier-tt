use crate::m20240818_183529_create_division::Division;
use crate::m20240825_222711_create_player_table::Player;
use sea_orm_migration::prelude::*;

#[derive(DeriveMigrationName)]
pub struct Migration;

#[async_trait::async_trait]
impl MigrationTrait for Migration {
    async fn up(&self, manager: &SchemaManager) -> Result<(), DbErr> {
        manager
            .create_table(
                Table::create()
                    .table(PlayerDivision::Table)
                    .if_not_exists()
                    .col(
                        ColumnDef::new(PlayerDivision::PlayerId)
                            .integer()
                            .not_null(),
                    )
                    .col(
                        ColumnDef::new(PlayerDivision::DivisionId)
                            .unsigned()
                            .not_null(),
                    )
                    .col(
                        ColumnDef::new(PlayerDivision::IsPresent)
                            .boolean()
                            .default(false),
                    )
                    .col(ColumnDef::new(PlayerDivision::SetPosition).integer().null())
                    .foreign_key(
                        ForeignKey::create()
                            .name("fk-player_id")
                            .from(PlayerDivision::Table, PlayerDivision::PlayerId)
                            .to(Player::Table, Player::Id)
                            .on_delete(ForeignKeyAction::Cascade),
                    )
                    .foreign_key(
                        ForeignKey::create()
                            .name("fk-Division_id")
                            .from(PlayerDivision::Table, PlayerDivision::DivisionId)
                            .to(Division::Table, Division::Id)
                            .on_delete(ForeignKeyAction::Cascade),
                    )
                    .primary_key(
                        Index::create()
                            .col(PlayerDivision::PlayerId)
                            .col(PlayerDivision::DivisionId),
                    )
                    .to_owned(),
            )
            .await
    }

    async fn down(&self, manager: &SchemaManager) -> Result<(), DbErr> {
        manager
            .drop_table(Table::drop().table(PlayerDivision::Table).to_owned())
            .await
    }
}

#[derive(DeriveIden)]
enum PlayerDivision {
    PlayerId,
    DivisionId,
    Table,
    IsPresent,
    SetPosition,
}
