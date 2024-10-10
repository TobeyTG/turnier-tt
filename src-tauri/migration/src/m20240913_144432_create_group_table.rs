use sea_orm_migration::{prelude::*, schema::*};

#[derive(DeriveMigrationName)]
pub struct Migration;

#[async_trait::async_trait]
impl MigrationTrait for Migration {
    async fn up(&self, manager: &SchemaManager) -> Result<(), DbErr> {
        manager
            .create_table(
                Table::create()
                    .table(Group::Table)
                    .if_not_exists()
                    .col(pk_auto(Group::Id))
                    .col(string(Group::Name))
                    .col(integer(Group::QualifyingPlaces))
                    .col(integer(Group::DivisionId).not_null())
                    .foreign_key(
                        ForeignKey::create()
                            .name("fk-group-division")
                            .from(Group::Table, Group::DivisionId)
                            .to(Division::Table, Division::Id),
                    )
                    .to_owned(),
            )
            .await
    }

    async fn down(&self, manager: &SchemaManager) -> Result<(), DbErr> {
        manager
            .drop_table(Table::drop().table(Group::Table).to_owned())
            .await
    }
}

#[derive(DeriveIden)]
enum Group {
    Table,
    Id,
    Name,
    QualifyingPlaces,
    DivisionId,
}

#[derive(DeriveIden)]
enum Division {
    Table,
    Id,
}
