use crate::triggers::create_triggers;
use migration::{Migrator, MigratorTrait};
use sea_orm::sqlx::{self, Connection, Row, SqliteConnection};
use sea_orm::{ConnectionTrait, Database, DatabaseConnection, DbBackend, DbErr, Statement};
use std::path::Path;

/// Writes a consistent copy of the open database to `path`, replacing the file.
pub async fn backup(db: &DatabaseConnection, path: &Path) -> Result<(), DbErr> {
    let _ = std::fs::remove_file(path);
    db.execute_raw(Statement::from_sql_and_values(
        DbBackend::Sqlite,
        "VACUUM INTO ?",
        [path.to_string_lossy().into_owned().into()],
    ))
    .await?;
    Ok(())
}

/// Replaces every table with the backup's rows, in one transaction. An older backup is migrated
/// first (on a temporary copy), so both schemas match column for column.
pub async fn restore(db: &DatabaseConnection, path: &Path) -> Result<(), DbErr> {
    let copy =
        std::env::temp_dir().join(format!("turnier-tt-restore-{}.sqlite", std::process::id()));
    std::fs::copy(path, &copy)
        .map_err(|e| DbErr::Custom(format!("Sicherung nicht lesbar: {e}")))?;
    let result = restore_from(db, &copy).await;
    let _ = std::fs::remove_file(&copy);
    result
}

async fn restore_from(db: &DatabaseConnection, copy: &Path) -> Result<(), DbErr> {
    let backup = Database::connect(format!("sqlite:{}", copy.display()))
        .await
        .map_err(|_| not_a_backup())?;
    let is_ours = backup
        .query_one_raw(Statement::from_string(
            DbBackend::Sqlite,
            "SELECT 1 FROM seaql_migrations LIMIT 1",
        ))
        .await
        .is_ok_and(|row| row.is_some());
    if !is_ours {
        return Err(not_a_backup());
    }
    Migrator::up(&backup, None).await.map_err(|_| {
        DbErr::Custom("Die Sicherung stammt aus einer neueren Turnier-TT-Version".into())
    })?;
    backup.close().await?;

    let mut conn = db
        .get_sqlite_connection_pool()
        .acquire()
        .await
        .map_err(sqlx_err)?;
    let triggers: Vec<String> =
        sqlx::query("SELECT name FROM sqlite_master WHERE type = 'trigger'")
            .fetch_all(&mut *conn)
            .await
            .map_err(sqlx_err)?
            .iter()
            .map(|row| row.get(0))
            .collect();
    for name in &triggers {
        exec(&mut conn, &format!("DROP TRIGGER \"{name}\"")).await?;
    }
    let copied = async {
        exec(&mut conn, "PRAGMA foreign_keys = OFF").await?;
        sqlx::query("ATTACH DATABASE ? AS backup")
            .bind(copy.to_string_lossy().into_owned())
            .execute(&mut *conn)
            .await
            .map_err(sqlx_err)?;
        copy_tables(&mut conn).await
    }
    .await;

    // Whatever failed above, the connection goes back to the pool with its checks and triggers.
    let _ = exec(&mut conn, "DETACH DATABASE backup").await;
    exec(&mut conn, "PRAGMA foreign_keys = ON").await?;
    drop(conn);
    create_triggers(db).await?;
    copied
}

async fn copy_tables(conn: &mut SqliteConnection) -> Result<(), DbErr> {
    let tables: Vec<String> = sqlx::query(
        "SELECT name FROM main.sqlite_master WHERE type = 'table'
         AND name NOT LIKE 'sqlite_%' AND name NOT IN ('seaql_migrations', 'roster')",
    )
    .fetch_all(&mut *conn)
    .await
    .map_err(sqlx_err)?
    .iter()
    .map(|row| row.get(0))
    .collect();
    let mut txn = conn.begin().await.map_err(sqlx_err)?;
    for table in &tables {
        exec(&mut txn, &format!("DELETE FROM main.\"{table}\"")).await?;
        exec(
            &mut txn,
            &format!("INSERT INTO main.\"{table}\" SELECT * FROM backup.\"{table}\""),
        )
        .await?;
    }
    txn.commit().await.map_err(sqlx_err)
}

/// `sql` is built from names in sqlite_master, never from user input.
async fn exec(conn: &mut SqliteConnection, sql: &str) -> Result<(), DbErr> {
    sqlx::raw_sql(sqlx::AssertSqlSafe(sql.to_owned()))
        .execute(conn)
        .await
        .map_err(sqlx_err)?;
    Ok(())
}

fn sqlx_err(err: sqlx::Error) -> DbErr {
    DbErr::Custom(format!("Wiederherstellen fehlgeschlagen: {err}"))
}

fn not_a_backup() -> DbErr {
    DbErr::Custom("Die Datei ist keine Turnier-TT-Sicherung".into())
}
