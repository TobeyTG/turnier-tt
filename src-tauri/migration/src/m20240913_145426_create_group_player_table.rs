use sea_orm_migration::prelude::*;

#[derive(DeriveMigrationName)]
pub struct Migration;

#[async_trait::async_trait]
impl MigrationTrait for Migration {
    async fn up(&self, manager: &SchemaManager) -> Result<(), DbErr> {
        manager
            .create_table(
                Table::create()
                    .table(GroupPlayer::Table)
                    .if_not_exists()
                    .col(ColumnDef::new(GroupPlayer::GroupId).integer().not_null())
                    .col(ColumnDef::new(GroupPlayer::PlayerId).integer().not_null())
                    .primary_key(
                        Index::create()
                            .col(GroupPlayer::GroupId)
                            .col(GroupPlayer::PlayerId)
                            .name("pk_group_player"),
                    )
                    .foreign_key(
                        ForeignKey::create()
                            .name("fk_groupplayer_group")
                            .from(GroupPlayer::Table, GroupPlayer::GroupId)
                            .to(Group::Table, Group::Id)
                            .on_delete(ForeignKeyAction::Cascade),
                    )
                    .foreign_key(
                        ForeignKey::create()
                            .name("fk_groupplayer_player")
                            .from(GroupPlayer::Table, GroupPlayer::PlayerId)
                            .to(Player::Table, Player::Id)
                            .on_delete(ForeignKeyAction::Cascade),
                    )
                    .to_owned(),
            )
            .await
    }

    async fn down(&self, manager: &SchemaManager) -> Result<(), DbErr> {
        manager
            .drop_table(Table::drop().table(GroupPlayer::Table).to_owned())
            .await
    }
}

#[derive(Iden)]
pub enum GroupPlayer {
    Table,
    GroupId,
    PlayerId,
}

#[derive(Iden)]
pub enum Group {
    Table,
    Id,
}

#[derive(Iden)]
pub enum Player {
    Table,
    Id,
}
