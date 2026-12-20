use sea_orm_migration::prelude::*;

#[derive(DeriveMigrationName)]
pub struct Migration;

#[async_trait::async_trait]
impl MigrationTrait for Migration {
    async fn up(&self, manager: &SchemaManager) -> Result<(), DbErr> {
        manager
            .create_table(
                Table::create()
                    .table(Tournament::Table)
                    .if_not_exists()
                    .col(
                        ColumnDef::new(Tournament::Id)
                            .integer()
                            .not_null()
                            .auto_increment()
                            .primary_key(),
                    )
                    .col(ColumnDef::new(Tournament::Uuid).uuid().unique_key())
                    .col(ColumnDef::new(Tournament::Name).string().not_null())
                    .col(ColumnDef::new(Tournament::Place).string().not_null())
                    .col(
                        ColumnDef::new(Tournament::PrintOnShout)
                            .boolean()
                            .not_null(),
                    )
                    .col(ColumnDef::new(Tournament::SyncData).boolean().not_null())
                    .col(ColumnDef::new(Tournament::Printer).string().not_null())
                    .col(
                        ColumnDef::new(Tournament::TableNumber)
                            .integer()
                            .not_null()
                            .default(10),
                    )
                    .to_owned(),
            )
            .await
    }

    async fn down(&self, manager: &SchemaManager) -> Result<(), DbErr> {
        manager
            .drop_table(Table::drop().table(Tournament::Table).to_owned())
            .await
    }
}

#[derive(DeriveIden)]
enum Tournament {
    Table,
    Id,
    Uuid,
    Name,
    Place,
    PrintOnShout,
    Printer,
    SyncData,
    TableNumber,
}
