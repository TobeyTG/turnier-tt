use sea_orm_migration::prelude::*;

/// The player list imported from nuLiga/click-TT: players to register from, kept across tournaments.
#[derive(DeriveMigrationName)]
pub struct Migration;

#[async_trait::async_trait]
impl MigrationTrait for Migration {
    async fn up(&self, manager: &SchemaManager) -> Result<(), DbErr> {
        manager
            .create_table(
                Table::create()
                    .table(Roster::Table)
                    .col(
                        ColumnDef::new(Roster::Id)
                            .integer()
                            .not_null()
                            .auto_increment()
                            .primary_key(),
                    )
                    .col(ColumnDef::new(Roster::FirstName).string().not_null())
                    .col(ColumnDef::new(Roster::LastName).string().not_null())
                    .col(ColumnDef::new(Roster::Club).string().null())
                    .col(ColumnDef::new(Roster::BirthYear).integer().null())
                    .col(ColumnDef::new(Roster::Ttr).integer().null())
                    .col(ColumnDef::new(Roster::Gender).string().null())
                    .to_owned(),
            )
            .await
    }

    async fn down(&self, manager: &SchemaManager) -> Result<(), DbErr> {
        manager
            .drop_table(Table::drop().table(Roster::Table).to_owned())
            .await
    }
}

#[derive(DeriveIden)]
enum Roster {
    Table,
    Id,
    FirstName,
    LastName,
    Club,
    BirthYear,
    Ttr,
    Gender,
}
