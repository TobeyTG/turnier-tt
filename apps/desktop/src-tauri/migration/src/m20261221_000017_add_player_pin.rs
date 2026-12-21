use sea_orm_migration::prelude::*;
use sea_orm_migration::sea_orm::{ConnectionTrait, Statement};
use std::collections::HashSet;

/// Self-scoring: every player gets a PIN to report their own results with.
#[derive(DeriveMigrationName)]
pub struct Migration;

#[async_trait::async_trait]
impl MigrationTrait for Migration {
    async fn up(&self, manager: &SchemaManager) -> Result<(), DbErr> {
        manager
            .alter_table(
                Table::alter()
                    .table(Player::Table)
                    .add_column(ColumnDef::new(Player::Pin).string().null())
                    .to_owned(),
            )
            .await?;
        manager
            .alter_table(
                Table::alter()
                    .table(Tournament::Table)
                    .add_column(
                        ColumnDef::new(Tournament::SelfScoring)
                            .boolean()
                            .not_null()
                            .default(false),
                    )
                    .to_owned(),
            )
            .await?;
        let db = manager.get_connection();
        let backend = manager.get_database_backend();
        let ids: Vec<i32> = db
            .query_all_raw(Statement::from_string(backend, "SELECT id FROM player"))
            .await?
            .iter()
            .map(|row| row.try_get("", "id"))
            .collect::<Result<_, _>>()?;
        let mut taken = HashSet::new();
        for id in ids {
            let pin = loop {
                let pin = rand::random_range(100_000..1_000_000u32);
                if taken.insert(pin) {
                    break pin;
                }
            };
            db.execute_raw(Statement::from_sql_and_values(
                backend,
                "UPDATE player SET pin = ? WHERE id = ?",
                [pin.to_string().into(), id.into()],
            ))
            .await?;
        }
        Ok(())
    }

    async fn down(&self, manager: &SchemaManager) -> Result<(), DbErr> {
        manager
            .alter_table(
                Table::alter()
                    .table(Player::Table)
                    .drop_column(Player::Pin)
                    .to_owned(),
            )
            .await?;
        manager
            .alter_table(
                Table::alter()
                    .table(Tournament::Table)
                    .drop_column(Tournament::SelfScoring)
                    .to_owned(),
            )
            .await
    }
}

#[derive(DeriveIden)]
enum Player {
    Table,
    Pin,
}

#[derive(DeriveIden)]
enum Tournament {
    Table,
    SelfScoring,
}
