use sea_orm_migration::prelude::*;

#[derive(DeriveMigrationName)]
pub struct Migration;

#[async_trait::async_trait]
impl MigrationTrait for Migration {
    async fn up(&self, manager: &SchemaManager) -> Result<(), DbErr> {
        manager
            .create_table(
                Table::create()
                    .table(Division::Table)
                    .if_not_exists()
                    .col(
                        ColumnDef::new(Division::Id)
                            .unsigned()
                            .not_null()
                            .primary_key()
                            .auto_increment(),
                    )
                    .col(ColumnDef::new(Division::Name).string().not_null())
                    .col(ColumnDef::new(Division::DivisionType).string().null())
                    .col(ColumnDef::new(Division::Gender).string().null())
                    .col(ColumnDef::new(Division::BirthYearFrom).unsigned().null())
                    .col(ColumnDef::new(Division::BirthYearTill).unsigned().null())
                    .col(ColumnDef::new(Division::Date).string().null())
                    .col(ColumnDef::new(Division::Time).string().null())
                    .col(ColumnDef::new(Division::TtrFrom).unsigned().null())
                    .col(ColumnDef::new(Division::TtrUntil).unsigned().null())
                    .col(ColumnDef::new(Division::WinSets).unsigned().null())
                    .col(ColumnDef::new(Division::StartMoney).unsigned().null())
                    .col(
                        ColumnDef::new(Division::LateRegistrationFee)
                            .unsigned()
                            .null(),
                    )
                    .col(ColumnDef::new(Division::WinningPoints).unsigned().null())
                    .col(ColumnDef::new(Division::KoRounds).unsigned().null())
                    .col(ColumnDef::new(Division::PlayOutThirdPlace).boolean().null())
                    .col(
                        ColumnDef::new(Division::PlayOutAllKoPlaces)
                            .boolean()
                            .null(),
                    )
                    .col(ColumnDef::new(Division::KoTroustRound).boolean().null())
                    .col(ColumnDef::new(Division::QualifyingPlaces).unsigned().null())
                    .col(ColumnDef::new(Division::Phase).string().null())
                    .to_owned(),
            )
            .await
    }

    async fn down(&self, manager: &SchemaManager) -> Result<(), DbErr> {
        manager
            .drop_table(Table::drop().table(Division::Table).to_owned())
            .await
    }
}

#[derive(DeriveIden)]
pub enum Division {
    Table,
    Id,
    Name,
    DivisionType,
    Gender,
    BirthYearFrom,
    BirthYearTill,
    Date,
    Time,
    TtrFrom,
    TtrUntil,
    WinSets,
    StartMoney,
    LateRegistrationFee,
    WinningPoints,
    KoRounds,
    PlayOutThirdPlace,
    PlayOutAllKoPlaces,
    KoTroustRound,
    QualifyingPlaces,
    Phase,
}
