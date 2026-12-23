use sea_orm_migration::prelude::*;

/// Proves to Turnier-TT Live that this app owns its tournament.
#[derive(DeriveMigrationName)]
pub struct Migration;

#[async_trait::async_trait]
impl MigrationTrait for Migration {
    async fn up(&self, manager: &SchemaManager) -> Result<(), DbErr> {
        let db = manager.get_connection();
        db.execute_unprepared(
            "ALTER TABLE tournament ADD COLUMN live_secret varchar NOT NULL DEFAULT ''",
        )
        .await?;
        db.execute_unprepared("UPDATE tournament SET live_secret = lower(hex(randomblob(32)))")
            .await?;
        Ok(())
    }

    async fn down(&self, manager: &SchemaManager) -> Result<(), DbErr> {
        manager
            .get_connection()
            .execute_unprepared("ALTER TABLE tournament DROP COLUMN live_secret")
            .await?;
        Ok(())
    }
}
