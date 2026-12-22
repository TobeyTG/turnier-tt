use sea_orm_migration::prelude::*;

/// The cash desk keeps what was collected and when, and whether the entry came late.
#[derive(DeriveMigrationName)]
pub struct Migration;

#[async_trait::async_trait]
impl MigrationTrait for Migration {
    async fn up(&self, manager: &SchemaManager) -> Result<(), DbErr> {
        let columns = [
            ColumnDef::new(Player::Late)
                .boolean()
                .not_null()
                .default(false)
                .to_owned(),
            ColumnDef::new(Player::PaidAmount)
                .integer()
                .null()
                .to_owned(),
            ColumnDef::new(Player::PaidAt)
                .big_integer()
                .null()
                .to_owned(),
        ];
        for mut column in columns {
            manager
                .alter_table(
                    Table::alter()
                        .table(Player::Table)
                        .add_column(&mut column)
                        .to_owned(),
                )
                .await?;
        }
        Ok(())
    }

    async fn down(&self, manager: &SchemaManager) -> Result<(), DbErr> {
        for column in [Player::Late, Player::PaidAmount, Player::PaidAt] {
            manager
                .alter_table(
                    Table::alter()
                        .table(Player::Table)
                        .drop_column(column)
                        .to_owned(),
                )
                .await?;
        }
        Ok(())
    }
}

#[derive(DeriveIden)]
enum Player {
    Table,
    Late,
    PaidAmount,
    PaidAt,
}
