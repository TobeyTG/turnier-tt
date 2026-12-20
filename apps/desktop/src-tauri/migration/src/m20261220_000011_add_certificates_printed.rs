use sea_orm_migration::prelude::*;

/// Whether the certificates of a finished class were printed, for the overview's marker.
#[derive(DeriveMigrationName)]
pub struct Migration;

#[async_trait::async_trait]
impl MigrationTrait for Migration {
    async fn up(&self, manager: &SchemaManager) -> Result<(), DbErr> {
        manager
            .alter_table(
                Table::alter()
                    .table(Division::Table)
                    .add_column(
                        ColumnDef::new(Division::CertificatesPrinted)
                            .boolean()
                            .not_null()
                            .default(false),
                    )
                    .to_owned(),
            )
            .await
    }

    async fn down(&self, manager: &SchemaManager) -> Result<(), DbErr> {
        manager
            .alter_table(
                Table::alter()
                    .table(Division::Table)
                    .drop_column(Division::CertificatesPrinted)
                    .to_owned(),
            )
            .await
    }
}

#[derive(DeriveIden)]
enum Division {
    Table,
    CertificatesPrinted,
}
