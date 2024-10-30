use sea_orm_migration::{prelude::*, schema::*};

#[derive(DeriveMigrationName)]
pub struct Migration;

#[async_trait::async_trait]
impl MigrationTrait for Migration {
    async fn up(&self, manager: &SchemaManager) -> Result<(), DbErr> {
        manager
            .create_table(
                Table::create()
                    .table(Event::Table)
                    .if_not_exists()
                    .col(pk_auto(Event::Id))
                    .col(ColumnDef::new(Event::DestinationTable).string().not_null())
                    .col(ColumnDef::new(Event::Method).string().not_null())
                    .col(ColumnDef::new(Event::Data).json().not_null())
                    .to_owned(),
            )
            .await?;

        manager
            .create_table(
                Table::create()
                    .table(EventConsumer::Table)
                    .if_not_exists()
                    .col(pk_auto(EventConsumer::Id))
                    .col(
                        ColumnDef::new(EventConsumer::LatestEventId)
                            .integer()
                            .null(),
                    )
                    .foreign_key(
                        ForeignKey::create()
                            .name("fk_latest_event_id")
                            .from(EventConsumer::Table, EventConsumer::LatestEventId)
                            .to(Event::Table, Event::Id),
                    )
                    .to_owned(),
            )
            .await
    }

    async fn down(&self, manager: &SchemaManager) -> Result<(), DbErr> {
        manager
            .drop_table(Table::drop().table(EventConsumer::Table).to_owned())
            .await?;

        manager
            .drop_table(Table::drop().table(Event::Table).to_owned())
            .await
    }
}

#[derive(DeriveIden)]
enum Event {
    Table,
    Id,
    DestinationTable,
    Method,
    Data,
}

#[derive(DeriveIden)]
enum EventConsumer {
    Table,
    Id,
    LatestEventId,
}
